import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  Heart,
  Disc,
  Mic2,
  History,
  PlusCircle,
  Disc3,
  ListMusic,
  X,
  ImagePlus,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractClientError, DEFAULT_COVER } from '../../services/api';
import useModalLayer from '../../hooks/useModalLayer';
import Modal from '../ui/Modal';
import ImageCropperModal, {
  ALLOWED_IMAGE_TYPES,
  MAX_RAW_IMAGE_SIZE_BYTES,
} from '../ui/ImageCropperModal';

const PRIMARY_LINKS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/top-albums', label: 'Top Albums', icon: Disc },
  { to: '/top-artists', label: 'Top Artists', icon: Mic2 },
  { to: '/liked', label: 'Liked Songs', icon: Heart },
  { to: '/history', label: 'Play History', icon: History },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, playlists, createPlaylist } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [pendingRawFile, setPendingRawFile] = useState(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [creating, setCreating] = useState(false);
  const coverInputRef = useRef(null);
  const coverPreviewRef = useRef('');
  const mobileDrawerRef = useRef(null);

  useModalLayer({
    isOpen: Boolean(isOpen),
    onEscape: onClose,
    containerRef: mobileDrawerRef,
  });

  useEffect(() => {
    coverPreviewRef.current = coverPreview;
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      if (coverPreviewRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(coverPreviewRef.current);
      }
    };
  }, []);

  const updateCoverPreview = (nextUrl) => {
    setCoverPreview((prev) => {
      if (prev && prev !== nextUrl && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return nextUrl;
    });
  };

  const handleCoverSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast('Please select a valid image file (JPG, PNG, WEBP).', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_RAW_IMAGE_SIZE_BYTES) {
      showToast('Source image must be less than 10MB.', 'error');
      e.target.value = '';
      return;
    }

    setPendingRawFile(file);
    setCropperOpen(true);
    e.target.value = '';
  };

  const resetModal = () => {
    setName('');
    setDescription('');
    setCoverFile(null);
    updateCoverPreview('');
    setPendingRawFile(null);
    setCropperOpen(false);
    setIsModalOpen(false);
  };

  const handleCreatePlaylist = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Playlist name is required.', 'error');
      return;
    }

    setCreating(true);
    try {
      const created = await createPlaylist({
        name: name.trim(),
        description: description.trim(),
        coverFile,
      });
      showToast(`Playlist "${created.name}" created!`, 'success');
      resetModal();
      onClose?.();
      navigate(`/playlists/${created._id}`);
    } catch (err) {
      showToast(extractClientError(err, 'Failed to create playlist.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 select-none overflow-y-auto bg-[#081b29]">
      <div>
        <div className="flex items-center justify-between px-2 mb-7">
          <div
            onClick={() => {
              navigate('/');
              onClose?.();
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl sw-brand-gradient flex items-center justify-center text-[#081b29] shadow-lg">
              <Disc3 className="w-5 h-5 animate-spin-slow" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              Sonic<span className="sw-text-gradient">Wave</span>
            </span>
          </div>

          <button
            onClick={onClose}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-[#8bd377] hover:bg-[#004558]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1.5">
          {PRIMARY_LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-200 border-l-[3px] ${
                  isActive
                    ? 'bg-[#007577]/55 text-white font-semibold border-[#8bd377] shadow-md'
                    : 'text-white/70 border-transparent hover:text-[#8bd377] hover:bg-[#004558]/65'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-[#f9f871]' : ''
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-8 pt-6 border-t border-[#007577]/40">
          <div className="flex items-center justify-between px-2 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/55">
              Your Playlists
            </span>
            <button
              onClick={() => {
                if (user) setIsModalOpen(true);
                else {
                  onClose?.();
                  navigate('/auth');
                }
              }}
              className="text-[#24a67f] hover:text-[#8bd377] transition"
              title="Create Custom Playlist"
            >
              <PlusCircle className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1 max-h-60 overflow-y-auto pr-1">
            {playlists.length === 0 ? (
              <p className="text-xs text-white/50 px-2 py-2">
                Create your first custom playlist
              </p>
            ) : (
              playlists.map((pl) => (
                <NavLink
                  key={pl._id}
                  to={`/playlists/${pl._id}`}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs truncate transition border-l-[3px] ${
                      isActive
                        ? 'bg-[#007577]/55 text-white font-semibold border-[#8bd377]'
                        : 'text-white/70 border-transparent hover:text-[#8bd377] hover:bg-[#004558]/60'
                    }`
                  }
                >
                  {pl.coverUrl ? (
                    <img
                      src={pl.coverUrl}
                      alt={pl.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_COVER;
                      }}
                      className="w-6 h-6 rounded-md object-cover flex-shrink-0"
                    />
                  ) : (
                    <ListMusic className="w-4 h-4 flex-shrink-0 text-[#8bd377]" />
                  )}
                  <span className="truncate">{pl.name}</span>
                </NavLink>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={resetModal}
        title="Create New Playlist"
      >
        <form onSubmit={handleCreatePlaylist} className="space-y-4">
          <div className="flex flex-col items-center">
            <div
              onClick={() => coverInputRef.current?.click()}
              className="relative w-32 h-32 rounded-2xl border-2 border-dashed border-[#007577] hover:border-[#8bd377] bg-[#081b29] overflow-hidden flex flex-col items-center justify-center cursor-pointer group transition"
            >
              {coverPreview ? (
                <>
                  <img
                    src={coverPreview}
                    alt="Playlist Cover Preview"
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
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Midnight Focus"
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-white/85 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows="3"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add an optional description..."
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl sw-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {creating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{creating ? 'Creating...' : 'Create Playlist'}</span>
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
          setCoverFile(file);
          updateCoverPreview(preview);
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
      />
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 border-r border-[#007577]/40 flex-shrink-0">
        {sidebarContent}
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-[#081b29]/80 backdrop-blur-sm"
          />
          <aside
            ref={mobileDrawerRef}
            className="relative w-64 max-w-[82vw] border-r border-[#007577]/60 h-full z-10 shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}