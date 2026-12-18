import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const CLIENT_APP_URL =
  import.meta.env.VITE_CLIENT_URL || 'http://localhost:5173';

const adminApi = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('adminAccessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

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