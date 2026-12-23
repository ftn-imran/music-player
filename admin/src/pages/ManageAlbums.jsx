import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Disc, Edit3, X, Loader2 } from 'lucide-react';
import adminApi, { DEFAULT_COVER, extractApiError } from '../services/adminApi';
import { useToast } from '../context/ToastContext';
import CoverUploader from '../components/upload/CoverUploader';
import ConfirmModal from '../components/ui/ConfirmModal';
import SmartCombobox from '../components/ui/SmartCombobox';

const THEME_SWATCHES = ['#007577', '#24a67f', '#8bd377', '#f9f871'];

export default function ManageAlbums({ isSuperAdmin }) {
  const { showToast } = useToast();
  const [albums, setAlbums] = useState([]);
  const [artists, setArtists] = useState([]);
  const [songs, setSongs] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingAlbum, setEditingAlbum] = useState(null);
  const [title, setTitle] = useState('');
  const [artistId, setArtistId] = useState('');
  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [genre, setGenre] = useState('Bollywood');
  const [themeColor, setThemeColor] = useState('#24a67f');
  const [selectedSongIds, setSelectedSongIds] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [albumToDelete, setAlbumToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [albumsRes, artistsRes, songsRes, genresRes] = await Promise.all([
        adminApi.get('/albums'),
        adminApi.get('/albums/artists'),
        adminApi.get('/songs?limit=300'),
        adminApi.get('/albums/genres'),
      ]);
      const loadedArtists = artistsRes.data.data || [];
      setAlbums(albumsRes.data.data || []);
      setArtists(loadedArtists);
      setSongs(songsRes.data.data || []);
      setGenres(genresRes.data.data || []);
      setArtistId((prev) =>
        prev && loadedArtists.some((a) => a._id === prev)
          ? prev
          : loadedArtists[0]?._id || ''
      );
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load albums.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const resetForm = () => {
    setEditingAlbum(null);
    setTitle('');
    setArtistId(artists[0]?._id || '');
    setReleaseYear(new Date().getFullYear());
    setGenre('Bollywood');
    setThemeColor('#24a67f');
    setSelectedSongIds([]);
    setCoverFile(null);
  };

  const startEditing = (album) => {
    setEditingAlbum(album);
    setTitle(album.title || '');
    setArtistId(album.artist?._id || album.artist || '');
    setReleaseYear(album.releaseYear || new Date().getFullYear());
    setGenre(album.genre || 'Bollywood');
    setThemeColor(album.themeColor || '#24a67f');
    setSelectedSongIds((album.songs || []).map((s) => s._id || s));
    setCoverFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSongSelection = (id) => {
    setSelectedSongIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmitAlbum = async (e) => {
    e.preventDefault();
    if (!title.trim() || !artistId) {
      return showToast('Album title and primary artist are required.', 'error');
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('artistId', artistId);
      formData.append('releaseYear', releaseYear);
      formData.append('genre', genre);
      formData.append('themeColor', themeColor);
      formData.append('songIds', JSON.stringify(selectedSongIds));
      if (coverFile) formData.append('cover', coverFile);

      if (editingAlbum) {
        await adminApi.put(`/admin/albums/${editingAlbum._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Album updated successfully!', 'success');
      } else {
        await adminApi.post('/admin/albums', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Album created successfully!', 'success');
      }

      resetForm();
      await fetchAll();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save album.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteAlbum = async () => {
    if (!isSuperAdmin || !albumToDelete) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/admin/albums/${albumToDelete._id}`);
      setAlbums((prev) => prev.filter((a) => a._id !== albumToDelete._id));
      if (editingAlbum?._id === albumToDelete._id) resetForm();
      setAlbumToDelete(null);
      showToast('Album and its local cover file deleted.', 'info');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete album.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 pb-10 animate-page-enter">
      {/* Create / Edit Album Form Card */}
      <div className="xl:col-span-1 p-5 sm:p-6 rounded-2xl bg-[#004558]/60 border border-[#007577]/45 backdrop-blur-md h-fit">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            {editingAlbum ? (
              <Edit3 className="w-5 h-5 text-[#8bd377]" />
            ) : (
              <Plus className="w-5 h-5 text-[#8bd377]" />
            )}
            <span>{editingAlbum ? 'Edit Album' : 'Create New Album'}</span>
          </h2>
          {editingAlbum && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition"
              title="Cancel Edit"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmitAlbum} className="space-y-4">
          <CoverUploader
            coverFile={coverFile}
            existingCoverUrl={editingAlbum?.coverUrl}
            onCoverSelect={setCoverFile}
            label="Album Cover (1:1 Crop • Max 2MB)"
          />

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Album Title <span className="text-[#f9f871]">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Midnight Echoes"
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Primary Artist <span className="text-[#f9f871]">*</span>
            </label>
            <select
              required
              value={artistId}
              onChange={(e) => setArtistId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            >
              <option value="">Select Artist</option>
              {artists.map((ar) => (
                <option key={ar._id} value={ar._id} className="bg-[#081b29]">
                  {ar.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-white/85 mb-1">
                Release Year
              </label>
              <input
                type="number"
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl sw-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-white/85 mb-1">
                Theme Accent
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value)}
                  className="w-10 h-10 rounded-xl bg-[#081b29] border border-[#007577] cursor-pointer p-1 flex-shrink-0"
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {THEME_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setThemeColor(hex)}
                      style={{ backgroundColor: hex }}
                      title={`Use ${hex}`}
                      className={`w-5 h-5 rounded-full border-2 transition ${
                        themeColor.toLowerCase() === hex
                          ? 'border-white scale-110'
                          : 'border-[#081b29]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <SmartCombobox
            label="Genre / Mood"
            required
            placeholder="Search or type album genre..."
            options={genres.map((g) => ({
              id: g.name || g,
              label: g.name || g,
            }))}
            value={{ id: genre, label: genre }}
            onChange={(sel) => setGenre(sel.label)}
          />

          <div>
            <label className="block text-xs text-white/85 mb-1.5">
              Assign Tracks ({selectedSongIds.length} selected)
            </label>
            <div className="max-h-40 overflow-y-auto rounded-xl bg-[#081b29]/75 border border-[#007577]/60 p-2 space-y-1">
              {songs.length === 0 ? (
                <p className="text-xs text-white/55 p-2">
                  No tracks uploaded yet.
                </p>
              ) : (
                songs.map((song) => (
                  <label
                    key={song._id}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#004558]/80 cursor-pointer text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSongIds.includes(song._id)}
                      onChange={() => toggleSongSelection(song._id)}
                      className="accent-[#24a67f] w-3.5 h-3.5 rounded"
                    />
                    <span className="text-white truncate">{song.title}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? 'Saving...'
                : editingAlbum
                ? 'Update Album'
                : 'Create Album'}
            </span>
          </button>
        </form>
      </div>

      {/* Existing Albums Grid */}
      <div className="xl:col-span-2 space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
          <Disc className="w-5 h-5 text-[#8bd377]" /> Existing Albums
          {!loading ? ` (${albums.length})` : ''}
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-[#004558]/50 border border-[#007577]/35 space-y-3"
              >
                <div className="w-full aspect-square rounded-xl bg-[#007577]/55" />
                <div className="h-4 w-3/4 rounded bg-[#007577]/65" />
                <div className="h-3 w-1/2 rounded bg-[#007577]/45" />
                <div className="h-8 w-full rounded-xl bg-[#007577]/40 mt-2" />
              </div>
            ))}
          </div>
        ) : albums.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-[#004558]/45 border border-[#007577]/40 text-sm text-white/70">
            No albums created yet.
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {albums.map((album) => {
            const count = album.songs?.length || 0;
            return (
              <div
                key={album._id}
                className="p-4 rounded-2xl bg-[#004558]/55 border border-[#007577]/40 sw-card-hover flex flex-col justify-between"
              >
                <div>
                  <img
                    src={album.coverUrl || DEFAULT_COVER}
                    alt={album.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_COVER;
                    }}
                    className="w-full aspect-square rounded-xl object-cover mb-3 bg-[#081b29] border border-[#007577]/45"
                  />
                  <h3 className="text-sm font-bold text-white truncate">
                    {album.title}
                  </h3>
                  <p className="text-xs text-white/70 truncate">
                    {album.artist?.name} • {album.releaseYear}
                  </p>
                  <p className="text-[11px] text-[#8bd377] font-semibold mt-1">
                    {count} {count === 1 ? 'track' : 'tracks'} assigned
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => startEditing(album)}
                    className="flex-1 py-2 rounded-xl bg-[#007577]/40 hover:bg-[#007577]/75 border border-[#007577] hover:border-[#8bd377] text-white hover:text-[#8bd377] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>

                  {isSuperAdmin && (
                    <button
                      onClick={() => setAlbumToDelete(album)}
                      className="flex-1 py-2 rounded-xl sw-btn-warning text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(albumToDelete)}
        title="Delete Album?"
        message="This permanently removes the album document and deletes its local cover artwork from disk. Assigned tracks will remain available as singles."
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        variant="warning"
        targetItem={
          albumToDelete
            ? {
                label: albumToDelete.title,
                sublabel: `${albumToDelete.artist?.name || 'Artist'} • ${
                  albumToDelete.releaseYear
                }`,
                image: albumToDelete.coverUrl || DEFAULT_COVER,
                shape: 'square',
              }
            : null
        }
        loading={deleting}
        onCancel={() => setAlbumToDelete(null)}
        onConfirm={handleConfirmDeleteAlbum}
      />
    </div>
  );
}