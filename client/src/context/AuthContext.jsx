import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [likedSongs, setLikedSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProfileAndPlaylists = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setLoading(false);
        return;
      }
      const [meRes, playlistsRes] = await Promise.all([
        api.get('/auth/me'),
        api.get('/playlists'),
      ]);
      setUser(meRes.data.data);
      setLikedSongs(meRes.data.data.likedSongs || []);
      setPlaylists(playlistsRes.data.data || []);
    } catch (error) {
      localStorage.removeItem('accessToken');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileAndPlaylists();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { user: loggedUser, accessToken } = res.data.data;
    localStorage.setItem('accessToken', accessToken);
    setUser(loggedUser);
    setLikedSongs(loggedUser.likedSongs || []);
    const plRes = await api.get('/playlists');
    setPlaylists(plRes.data.data || []);
    return loggedUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    return res.data;
  };

  const verifySignupOtp = async (email, otp) => {
    const res = await api.post('/auth/verify-otp', { email, otp });
    const { user: verifiedUser, accessToken } = res.data.data;
    localStorage.setItem('accessToken', accessToken);
    setUser(verifiedUser);
    setLikedSongs([]);
    setPlaylists([]);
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
    return res.data;
  };

  const deleteAccount = async () => {
    const res = await api.delete('/auth/account');
    localStorage.removeItem('accessToken');
    setUser(null);
    setLikedSongs([]);
    setPlaylists([]);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network errors on logout
    }
    localStorage.removeItem('accessToken');
    setUser(null);
    setLikedSongs([]);
    setPlaylists([]);
  };

  const toggleLikeSong = async (song) => {
    if (!user) return false;
    try {
      const res = await api.post(`/songs/${song._id}/like`);
      setLikedSongs(res.data.data.likedSongs || []);
      return res.data.data.liked;
    } catch (error) {
      return false;
    }
  };

  const isSongLiked = (songId) => {
    return likedSongs.some((s) => (s._id || s) === songId);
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