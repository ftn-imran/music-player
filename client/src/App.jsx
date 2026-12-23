import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { PlayerProvider } from './context/PlayerContext';
import AppLayout from './components/layout/AppLayout';
import Home from './pages/Home';
import Explore from './pages/Explore';
import CatalogView from './pages/CatalogView';
import AlbumDetails from './pages/AlbumDetails';
import PlaylistDetails from './pages/PlaylistDetails';
import LikedSongs from './pages/LikedSongs';
import History from './pages/History';
import Auth from './pages/Auth';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <PlayerProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/explore" element={<Explore />} />
                <Route
                  path="/top-albums"
                  element={<CatalogView type="albums" />}
                />
                <Route
                  path="/top-artists"
                  element={<CatalogView type="artists" />}
                />
                <Route path="/albums/:id" element={<AlbumDetails />} />
                <Route path="/playlists/:id" element={<PlaylistDetails />} />
                <Route path="/liked" element={<LikedSongs />} />
                <Route path="/history" element={<History />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </PlayerProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}