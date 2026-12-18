import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, Trash2, Edit3, ImagePlus, Loader2 } from 'lucide-react';
import api, { DEFAULT_COVER, extractClientError } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SongRow from '../components/cards/SongRow';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import ImageCropperModal, {
  MAX_IMAGE_SIZE_BYTES,
} from '../components/ui/ImageCropperModal';

export default function PlaylistDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { playSong } = usePlayer();
  const { user, updatePlaylist, removeSongFromPlaylist, deletePlaylist } =
    useAuth();
  const { showToast } = useToast();

  const [playlist, setPlaylist] = useState(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [pendingRawFile, setPendingRawFile] = useState(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [editCoverFile, setEditCoverFile] = useState(null);
  const [editCoverPreview, setEditCoverPreview] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const fileInputRef = useRef(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchPlaylist = async () => {
      try {
        const res = await api.get(`/playlists/${id}`);
        setPlaylist(res.data.data);
      } catch (err) {
        showToast(extractClientError(err, 'Could not load playlist.'), 'error');
      }
    };
    fetchPlaylist();
  }, [id]);

  if (!playlist) return null;

  const isOwner =
    user && (playlist.owner?._id === user._id || playlist.owner === user._id);

  const openEditModal = () => {
    setEditName(playlist.name || '');
    setEditDesc(playlist.description || '');
    setEditCoverFile(null);
    setEditCoverPreview(playlist.coverUrl || '');
    setEditOpen(true);
  };

  const handleCoverSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WEBP).', 'error');
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      showToast('Cover photo must be less than 2MB.', 'error');
      e.target.value = '';
      return;
    }

    setPendingRawFile(file);
    setCropperOpen(true);
    e.target.value = '';
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      showToast('Playlist name cannot be empty.', 'error');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await updatePlaylist(playlist._id, {
        name: editName.trim(),
        description: editDesc.trim(),
        coverFile: editCoverFile,
      });
      setPlaylist(updated);
      setEditOpen(false);
      showToast('Playlist updated successfully!', 'success');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to update playlist.'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveSong = async (songId) => {
    const updated = await removeSongFromPlaylist(playlist._id, songId);
    setPlaylist(updated);
    showToast('Track removed from playlist.', 'info');
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await deletePlaylist(playlist._id);
      setDeleteOpen(false);
      showToast('Playlist deleted.', 'info');
      navigate('/');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to delete playlist.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const playlistCover =
    playlist.coverUrl || playlist.songs?.[0]?.coverUrl || DEFAULT_COVER;
  const trackCount = playlist.songs?.length || 0;

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 animate-page-enter">
      <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-[#004558]/90 via-[#004558]/70 to-[#081b29] border border-[#007577]/65 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-6 shadow-xl">
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6 text-center sm:text-left min-w-0 w-full">
          <img
            src={playlistCover}
            alt={playlist.name}
            className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl object-cover shadow-2xl flex-shrink-0 border border-[#007577]"
          />
          <div className="space-y-2 min-w-0 flex-1">
            <span className="text-xs uppercase tracking-widest text-[#8bd377] font-bold">
              Custom Playlist
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white line-clamp-2 break-words">
              {playlist.name}
            </h1>
            {playlist.description && (
              <p className="text-xs sm:text-sm text-white/80 line-clamp-2">
                {playlist.description}
              </p>
            )}
            <p className="text-xs text-white/65">
              {trackCount} {trackCount === 1 ? 'track' : 'tracks'}
            </p>
            {trackCount > 0 && (
              <div className="pt-1">
                <button
                  onClick={() => playSong(playlist.songs[0], playlist.songs)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full sw-btn-primary text-xs sm:text-sm"
                >
                  <Play className="w-4 h-4 fill-current" /> Play All
                </button>
              </div>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <button
              onClick={openEditModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl sw-btn-secondary text-xs font-semibold"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </button>
            <button
              onClick={() => setDeleteOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl sw-btn-warning text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        )}
      </div>

      {trackCount === 0 ? (
        <EmptyState
          title="This playlist is currently empty"
          subtitle="Click the '+' icon on any song row across Home or Explore to add tracks here."
          actionLabel="Explore Songs"
          onAction={() => navigate('/explore')}
        />
      ) : (
        <div className="space-y-1">
          {playlist.songs.map((song, idx) => (
            <SongRow
              key={song._id}
              song={song}
              index={idx}
              songList={playlist.songs}
              onRemoveFromPlaylist={isOwner ? handleRemoveSong : undefined}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Playlist"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="flex flex-col items-center">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="relative w-32 h-32 rounded-2xl border-2 border-dashed border-[#007577] hover:border-[#8bd377] bg-[#081b29] overflow-hidden flex flex-col items-center justify-center cursor-pointer group transition"
            >
              {editCoverPreview ? (
                <>
                  <img
                    src={editCoverPreview}
                    alt="Cover Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-[#081b29]/75 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-semibold text-[#f9f871] transition">
                    Crop New Cover
                  </div>
                </>
              ) : (
                <div className="text-center p-3">
                  <ImagePlus className="w-6 h-6 text-[#8bd377] mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-white">Cover Photo</p>
                  <p className="text-[10px] text-white/60">1:1 Crop • Max 2MB</p>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverSelect}
              className="hidden"
            />
          </div>

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Playlist Name *
            </label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Description
            </label>
            <textarea
              rows="3"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingEdit}
            className="w-full py-2.5 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </Modal>

      <ImageCropperModal
        isOpen={cropperOpen}
        imageFile={pendingRawFile}
        title="Crop Playlist Cover (1:1)"
        shape="square"
        onCancel={() => {
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
        onCropComplete={(file, preview) => {
          setEditCoverFile(file);
          setEditCoverPreview(preview);
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
      />

      <ConfirmModal
        isOpen={deleteOpen}
        title="Delete Playlist?"
        message="This will permanently delete the playlist from your library and remove its uploaded cover image from local server storage."
        confirmLabel="Confirm Delete"
        cancelLabel="Cancel"
        variant="warning"
        targetItem={{
          label: playlist.name,
          sublabel: `${trackCount} ${trackCount === 1 ? 'track' : 'tracks'}`,
          image: playlistCover,
          shape: 'square',
        }}
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}