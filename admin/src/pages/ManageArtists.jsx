import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  Mic2,
  Edit3,
  X,
  Loader2,
} from 'lucide-react';
import adminApi, { DEFAULT_COVER, extractApiError } from '../services/adminApi';
import { useToast } from '../context/ToastContext';
import CoverUploader from '../components/upload/CoverUploader';
import ConfirmModal from '../components/ui/ConfirmModal';

export default function ManageArtists({ isSuperAdmin }) {
  const { showToast } = useToast();
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingArtist, setEditingArtist] = useState(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [verified, setVerified] = useState(true);
  const [avatarFile, setAvatarFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [artistToDelete, setArtistToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchArtists = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/albums/artists');
      setArtists(res.data.data || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load artists.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArtists();
  }, []);

  const resetForm = () => {
    setEditingArtist(null);
    setName('');
    setBio('');
    setVerified(true);
    setAvatarFile(null);
  };

  const startEditing = (artist) => {
    setEditingArtist(artist);
    setName(artist.name || '');
    setBio(artist.bio || '');
    setVerified(Boolean(artist.verified));
    setAvatarFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitArtist = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('bio', bio.trim());
      formData.append('verified', verified);
      if (avatarFile) formData.append('avatar', avatarFile);

      if (editingArtist) {
        await adminApi.put(`/admin/artists/${editingArtist._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Artist profile updated!', 'success');
      } else {
        await adminApi.post('/admin/artists', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Artist profile created!', 'success');
      }

      resetForm();
      await fetchArtists();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save artist.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteArtist = async () => {
    if (!isSuperAdmin || !artistToDelete) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/admin/artists/${artistToDelete._id}`);
      setArtists((prev) => prev.filter((a) => a._id !== artistToDelete._id));
      if (editingArtist?._id === artistToDelete._id) resetForm();
      setArtistToDelete(null);
      showToast('Artist profile and avatar file deleted.', 'info');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete artist.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 pb-10 animate-page-enter">
      {/* Add / Edit Artist Form Card */}
      <div className="xl:col-span-1 p-5 sm:p-6 rounded-2xl bg-[#004558]/60 border border-[#007577]/45 backdrop-blur-md h-fit">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            {editingArtist ? (
              <Edit3 className="w-5 h-5 text-[#8bd377]" />
            ) : (
              <Plus className="w-5 h-5 text-[#8bd377]" />
            )}
            <span>
              {editingArtist ? 'Edit Artist Profile' : 'Add Artist Profile'}
            </span>
          </h2>
          {editingArtist && (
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

        <form onSubmit={handleSubmitArtist} className="space-y-4">
          <CoverUploader
            coverFile={avatarFile}
            existingCoverUrl={editingArtist?.avatarUrl}
            onCoverSelect={setAvatarFile}
            label="Artist Photo (1:1 Crop • Max 2MB)"
            shape="circle"
          />

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Artist Name <span className="text-[#f9f871]">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Arijit Singh"
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-white/85 mb-1">Biography</label>
            <textarea
              rows="3"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short artist biography..."
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-white/85 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              className="accent-[#24a67f] w-4 h-4 rounded"
            />
            Show Verified Artist Badge
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? 'Saving...'
                : editingArtist
                ? 'Update Artist'
                : 'Create Artist'}
            </span>
          </button>
        </form>
      </div>

      {/* Verified Artists Grid */}
      <div className="xl:col-span-2 space-y-4">
        <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
          <Mic2 className="w-5 h-5 text-[#8bd377]" /> Verified Artists
          {!loading ? ` (${artists.length})` : ''}
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-[#004558]/50 border border-[#007577]/35 flex flex-col items-center space-y-3"
              >
                <div className="w-24 h-24 rounded-full bg-[#007577]/55" />
                <div className="h-4 w-2/3 rounded bg-[#007577]/65" />
                <div className="h-3 w-4/5 rounded bg-[#007577]/45" />
                <div className="h-8 w-full rounded-xl bg-[#007577]/40 mt-2" />
              </div>
            ))}
          </div>
        ) : artists.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-[#004558]/45 border border-[#007577]/40 text-sm text-white/70">
            No artists created yet.
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {artists.map((artist) => (
            <div
              key={artist._id}
              className="p-4 rounded-2xl bg-[#004558]/55 border border-[#007577]/40 sw-card-hover flex flex-col justify-between text-center"
            >
              <div>
                <img
                  src={artist.avatarUrl || DEFAULT_COVER}
                  alt={artist.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_COVER;
                  }}
                  className="w-24 h-24 rounded-full object-cover mx-auto mb-3 ring-2 ring-[#8bd377]/40"
                />
                <div className="flex items-center justify-center gap-1.5">
                  <h3 className="text-sm font-bold text-white truncate">
                    {artist.name}
                  </h3>
                  {artist.verified && (
                    <CheckCircle2
                      className="w-4 h-4 text-[#f9f871] flex-shrink-0"
                      title="Verified Artist"
                    />
                  )}
                </div>
                <p className="text-xs text-white/70 line-clamp-2 mt-1">
                  {artist.bio || 'Official artist on SonicWave.'}
                </p>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => startEditing(artist)}
                  className="flex-1 py-2 rounded-xl bg-[#007577]/40 hover:bg-[#007577]/75 border border-[#007577] hover:border-[#8bd377] text-white hover:text-[#8bd377] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>

                {isSuperAdmin && (
                  <button
                    onClick={() => setArtistToDelete(artist)}
                    className="flex-1 py-2 rounded-xl sw-btn-warning text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(artistToDelete)}
        title="Delete Artist Profile?"
        message="This permanently removes the artist profile from MongoDB and deletes their locally stored avatar photo from disk. Artists linked to existing tracks or albums cannot be deleted until those items are reassigned or removed."
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        variant="warning"
        targetItem={
          artistToDelete
            ? {
                label: artistToDelete.name,
                sublabel: artistToDelete.verified ? 'Verified Artist' : 'Artist',
                image: artistToDelete.avatarUrl || DEFAULT_COVER,
                shape: 'circle',
              }
            : null
        }
        loading={deleting}
        onCancel={() => setArtistToDelete(null)}
        onConfirm={handleConfirmDeleteArtist}
      />
    </div>
  );
}