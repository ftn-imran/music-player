import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getOrCreateGuestId = () => {
  const key = 'sonicwave_guest_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, id);
  }
  return id;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['x-guest-id'] = getOrCreateGuestId();
  return config;
});

export const extractClientError = (err, fallback = 'Something went wrong.') => {
  if (!err?.response) {
    return 'Cannot connect to the SonicWave server. Please make sure the backend is running.';
  }
  return err.response?.data?.message || fallback;
};

export const getStreamUrl = (songId) => `${API_BASE_URL}/songs/stream/${songId}`;

export const DEFAULT_COVER =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80';

export default api;