import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import api, { bumpClientAuthEpoch, extractClientError } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext();

const saveTokens = (accessToken, refreshToken) => {
  if (accessToken) localStorage.setItem('accessToken', accessToken);
  if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
};

const clearTokens = () => {
  bumpClientAuthEpoch();
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
};

export const AuthProvider = ({ children }) => {
  const { showToast } = useToast();
  const [user, setUser] = useState(null);
  const [likedSongs, setLikedSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [likingIds, setLikingIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const isMountedRef = useRef(true);
  const initFetchedRef = useRef(false);
  const inFlightAuthRef = useRef(null);

  const resetAuthState = useCallback(() => {
    clearTokens();
    setUser(null);
    setLikedSongs([]);
    setPlaylists([]);
    setAuthError('');
  }, []);

  const fetchProfileAndPlaylists = useCallback(async () => {
    if (inFlightAuthRef.current) {
      return inFlightAuthRef.current;
    }

    const token = localStorage.getItem('accessToken');
    const refreshToken = localStorage.getItem('refreshToken');
    if (!token && !refreshToken) {
      if (isMountedRef.current) setLoading(false);
      return null;
    }

    const requestPromise = (async () => {
      try {
        const [meRes, playlistsRes] = await Promise.all([
          api.get('/auth/me'),
          api.get('/playlists'),
        ]);
        if (isMountedRef.current) {
          setUser(meRes.data.data);
          setLikedSongs((meRes.data.data?.likedSongs || []).filter(Boolean));
          setPlaylists(playlistsRes.data.data || []);
          setAuthError('');
        }
        return meRes.data.data;
      } catch (error) {
        if (
          error?.code === 'ERR_CANCELED' ||
          error?.name === 'CanceledError' ||
          error?.code === 'ERR_AUTH_STALE'
        ) {
          return null;
        }

        const status = error?.response?.status;
        if (status === 401 || status === 403) {
          if (isMountedRef.current) resetAuthState();
        } else {
          // Keep existing session & tokens intact on 429, 5xx, or transient network errors
          const msg =
            status === 429
              ? 'Too many requests right now. Your session is still active — please retry in a moment.'
              : extractClientError(
                  error,
                  'Could not verify your profile right now. Keeping your session active.'
                );
          if (isMountedRef.current) {
            setAuthError(msg);
            showToast(msg, 'error');
          }
        }
        return null;
      } finally {
        inFlightAuthRef.current = null;
        if (isMountedRef.current) setLoading(false);
      }
    })();

    inFlightAuthRef.current = requestPromise;
    return requestPromise;
  }, [resetAuthState, showToast]);

  useEffect(() => {
    isMountedRef.current = true;
    // StrictMode-safe single initialization: mount #2 skips firing duplicate /auth/me & /playlists calls
    if (!initFetchedRef.current) {
      initFetchedRef.current = true;
      fetchProfileAndPlaylists();
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [fetchProfileAndPlaylists]);

  useEffect(() => {
    const handleAuthExpired = () => {
      resetAuthState();
    };
    window.addEventListener('sonicwave-auth-expired', handleAuthExpired);
    return () => window.removeEventListener('sonicwave-auth-expired', handleAuthExpired);
  }, [resetAuthState]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: loggedUser, accessToken, refreshToken } = res.data.data;
    saveTokens(accessToken, refreshToken);
    setUser(loggedUser);
    setLikedSongs((loggedUser.likedSongs || []).filter(Boolean));
    setAuthError('');
    try {
      const plRes = await api.get('/playlists');
      setPlaylists(plRes.data.data || []);
    } catch {
      setPlaylists([]);
    }
    return loggedUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    return res.data;
  };

  const verifySignupOtp = async (email, otp) => {
    const res = await api.post('/auth/verify-otp', { email, otp });
    const { user: verifiedUser, accessToken, refreshToken } = res.data.data;
    saveTokens(accessToken, refreshToken);
    setUser(verifiedUser);
    setLikedSongs([]);
    setPlaylists([]);
    setAuthError('');
    return verifiedUser;
  };

  const resendOtp = async (email, purpose = 'signup') => {
    const res = await api.post('/auth/resend-otp', { email, purpose });
    return res.data;
  };

  const forgotPassword = async (email) => {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  };

  const resetPassword = async (email, otp, newPassword) => {
    const res = await api.post('/auth/reset-password', {
      email,
      otp,
      newPassword,
    });
    return res.data;
  };

  const updateProfile = async (formData) => {
    const res = await api.put('/auth/profile', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setUser(res.data.data);
    return res.data;
  };

  const changePassword = async (currentPassword, newPassword) => {
    const res = await api.put('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    const { accessToken, refreshToken } = res.data?.data || {};
    saveTokens(accessToken, refreshToken);
    return res.data;
  };

  const deleteAccount = async () => {
    const res = await api.delete('/auth/account');
    resetAuthState();
    return res.data;
  };

  const logout = async () => {
    bumpClientAuthEpoch();
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // Ignore network errors on logout
    }
    resetAuthState();
  };

  const toggleLikeSong = async (song) => {
    const songId = song?._id;
    if (!user || !songId || likingIds.has(songId)) return false;

    setLikingIds((prev) => {
      const next = new Set(prev);
      next.add(songId);
      return next;
    });

    try {
      const res = await api.post(`/songs/${songId}/like`);
      setLikedSongs((res.data.data.likedSongs || []).filter(Boolean));
      return res.data.data.liked;
    } catch (error) {
      showToast(extractClientError(error, 'Failed to update liked songs.'), 'error');
      return null;
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(songId);
        return next;
      });
    }
  };

  const isLikePending = (songId) => Boolean(songId && likingIds.has(songId));

  const isSongLiked = (songId) => {
    if (!songId) return false;
    return likedSongs.some((s) => s && (s._id || s) === songId);
  };

  const createPlaylist = async ({ name, description = '', coverFile = null }) => {
    const formData = new FormData();
    formData.append('name', name);
    formData.append('description', description);
    if (coverFile) {
      formData.append('cover', coverFile);
    }

    const res = await api.post('/playlists', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    setPlaylists((prev) => [res.data.data, ...prev]);
    return res.data.data;
  };

  const updatePlaylist = async (
    playlistId,
    { name, description = '', coverFile = null }
  ) => {
    const formData = new FormData();
    formData.append('name', name);
    formData.append('description', description);
    if (coverFile) {
      formData.append('cover', coverFile);
    }

    const res = await api.put(`/playlists/${playlistId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const updated = res.data.data;
    setPlaylists((prev) =>
      prev.map((pl) => (pl._id === playlistId ? updated : pl))
    );
    return updated;
  };

  const addSongToPlaylist = async (playlistId, songId) => {
    const res = await api.post(`/playlists/${playlistId}/songs`, { songId });
    setPlaylists((prev) =>
      prev.map((pl) => (pl._id === playlistId ? res.data.data : pl))
    );
    return res.data.data;
  };

  const removeSongFromPlaylist = async (playlistId, songId) => {
    const res = await api.delete(`/playlists/${playlistId}/songs/${songId}`);
    setPlaylists((prev) =>
      prev.map((pl) => (pl._id === playlistId ? res.data.data : pl))
    );
    return res.data.data;
  };

  const deletePlaylist = async (playlistId) => {
    await api.delete(`/playlists/${playlistId}`);
    setPlaylists((prev) => prev.filter((pl) => pl._id !== playlistId));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        likedSongs,
        playlists,
        login,
        register,
        verifySignupOtp,
        resendOtp,
        forgotPassword,
        resetPassword,
        updateProfile,
        changePassword,
        deleteAccount,
        logout,
        toggleLikeSong,
        isLikePending,
        isSongLiked,
        createPlaylist,
        updatePlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        deletePlaylist,
        refreshUser: fetchProfileAndPlaylists,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);