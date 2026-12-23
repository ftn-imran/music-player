import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const CLIENT_APP_URL =
  import.meta.env.VITE_CLIENT_URL || 'http://localhost:5173';

const adminApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'x-app-portal': 'admin',
  },
});

adminApi.interceptors.request.use((config) => {
  config.headers['x-app-portal'] = 'admin';
  const token = localStorage.getItem('adminAccessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const AUTH_SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/forgot-password',
  '/auth/resend-otp',
  '/auth/reset-password',
  '/auth/refresh-token',
  '/auth/logout',
];

let adminRefreshPromise = null;
let adminAuthEpoch = 0;

export const bumpAdminAuthEpoch = () => {
  adminAuthEpoch += 1;
};

export const clearAdminTokens = () => {
  bumpAdminAuthEpoch();
  localStorage.removeItem('adminAccessToken');
  localStorage.removeItem('adminRefreshToken');
  window.dispatchEvent(new Event('sonicwave-admin-auth-expired'));
};

adminApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const url = originalRequest?.url || '';

    const shouldSkip =
      !originalRequest ||
      status !== 401 ||
      originalRequest._retry ||
      AUTH_SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (shouldSkip) {
      return Promise.reject(error);
    }

    const storedRefreshToken = localStorage.getItem('adminRefreshToken');
    if (!storedRefreshToken) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const requestEpoch = adminAuthEpoch;

    try {
      if (!adminRefreshPromise) {
        adminRefreshPromise = axios
          .post(
            `${API_BASE_URL}/auth/refresh-token`,
            { refreshToken: storedRefreshToken, portal: 'admin' },
            { withCredentials: true, headers: { 'x-app-portal': 'admin' } }
          )
          .then((res) => {
            if (requestEpoch !== adminAuthEpoch) {
              const cancelled = new Error('Admin auth session changed during refresh');
              cancelled.code = 'ERR_AUTH_STALE';
              throw cancelled;
            }
            const { accessToken, refreshToken } = res.data?.data || {};
            if (!accessToken || !refreshToken) {
              throw new Error('Invalid admin refresh response');
            }
            localStorage.setItem('adminAccessToken', accessToken);
            localStorage.setItem('adminRefreshToken', refreshToken);
            return accessToken;
          })
          .finally(() => {
            adminRefreshPromise = null;
          });
      }

      const newAccessToken = await adminRefreshPromise;
      if (requestEpoch !== adminAuthEpoch) {
        return Promise.reject(error);
      }
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return adminApi(originalRequest);
    } catch (refreshError) {
      const refreshStatus = refreshError?.response?.status;
      if (
        requestEpoch === adminAuthEpoch &&
        (refreshStatus === 401 || refreshStatus === 403)
      ) {
        clearAdminTokens();
      }
      return Promise.reject(refreshError);
    }
  }
);

export const extractApiError = (
  err,
  fallback = 'Request failed. Please try again.'
) => {
  if (!err?.response) {
    return 'Cannot connect to the backend server. Ensure Express is running on port 5000.';
  }
  if (err.response.status === 429) {
    return (
      err.response.data?.message ||
      'Too many attempts from this IP. Please wait a few minutes.'
    );
  }
  if (err.response.status === 403) {
    return (
      err.response.data?.message ||
      'Access denied: Your role does not have permission for this action.'
    );
  }
  return err.response.data?.message || fallback;
};

export const getStreamUrl = (songId) => `${API_BASE_URL}/songs/stream/${songId}`;

export const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';

export default adminApi;