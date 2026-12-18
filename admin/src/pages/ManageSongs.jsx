import React, { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import adminApi, { extractApiError, DEFAULT_COVER } from '../services/adminApi';
import { useToast } from '../context/ToastContext';
import SongsTable from '../components/tables/SongsTable';
import SongFormModal from '../components/upload/SongFormModal';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function ManageSongs({ isSuperAdmin }) {
  const { showToast } = useToast();
  const [songs, setSongs] = useState([]);
  const [artists, setArtists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [genres, setGenres] = useState([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSong, setEditingSong] = useState(null);

  const [songToDelete, setSongToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = async () => {
    try {
      const [songsRes, artistsRes, albumsRes, genresRes] = await Promise.all([
        adminApi.get('/songs?limit=250'),
        adminApi.get('/albums/artists'),
        adminApi.get('/albums'),
        adminApi.get('/albums/genres'),
      ]);
      setSongs(songsRes.data.data || []);
      setArtists(artistsRes.data.data || []);
      setAlbums(albumsRes.data.data || []);
      setGenres(genresRes.data.data || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to fetch tracks.'), 'error');
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleConfirmDeleteSong = async () => {
    if (!isSuperAdmin || !songToDelete) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/admin/songs/${songToDelete._id}`);
      setSongs((prev) => prev.filter((s) => s._id !== songToDelete._id));
      setSongToDelete(null);
      showToast('Track and local files deleted.', 'info');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete track.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredSongs = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.artist?.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.genre?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-10 animate-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Manage Audio Tracks ({songs.length})
          </h1>
          <p className="text-xs text-white/70">
            Upload unique tracks with searchable/auto-create artists, albums,
            and genres
          </p>
        </div>

        <button
          onClick={() => {
            setEditingSong(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl sw-btn-primary text-xs sm:text-sm"
        >
          <Plus className="w-4 h-4" /> Upload New Track
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#8bd377] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by title, artist, or genre..."
          className="w-full pl-10 pr-4 py-2 rounded-xl sw-input text-xs sm:text-sm"
        />
      </div>

      <SongsTable
        songs={filteredSongs}
        canDelete={isSuperAdmin}
        onEdit={(song) => {
          setEditingSong(song);
          setIsModalOpen(true);
        }}
        onDelete={(song) => setSongToDelete(song)}
      />

      <SongFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchAll}
        artists={artists}
        albums={albums}
        genres={genres}
        editingSong={editingSong}
      />

      <ConfirmModal
        isOpen={Boolean(songToDelete)}
        title="Delete Track & Local Files?"
        message="This will permanently delete the track record from MongoDB, remove its local MP3 audio and cover image from disk, and clear it from playlists and play history."
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        variant="warning"
        targetItem={
          songToDelete
            ? {
                label: songToDelete.title,
                sublabel: `${songToDelete.artist?.name || 'Unknown Artist'} • ${
                  songToDelete.genre || 'Track'
                }`,
                image:
                  songToDelete.coverUrl ||
                  songToDelete.album?.coverUrl ||
                  DEFAULT_COVER,
                shape: 'square',
              }
            : null
        }
        loading={deleting}
        onCancel={() => setSongToDelete(null)}
        onConfirm={handleConfirmDeleteSong}
      />
    </div>
  );
}