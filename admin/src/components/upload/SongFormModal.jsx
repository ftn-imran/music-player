import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertCircle, CheckCircle2, Loader2, Music2 } from 'lucide-react';
import AudioDropzone from './AudioDropzone';
import CoverUploader from './CoverUploader';
import SmartCombobox from '../ui/SmartCombobox';
import adminApi, { extractApiError } from '../../services/adminApi';
import { useToast } from '../../context/ToastContext';
import useModalLayer from '../../hooks/useModalLayer';

export default function SongFormModal({
  isOpen,
  onClose,
  onSuccess,
  artists = [],
  albums = [],
  genres = [],
  editingSong = null,
}) {
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [titleExists, setTitleExists] = useState(false);
  const [checkingTitle, setCheckingTitle] = useState(false);

  const [artistSelection, setArtistSelection] = useState({ id: '', label: '' });
  const [albumSelection, setAlbumSelection] = useState({ id: '', label: '' });
  const [genreSelection, setGenreSelection] = useState({
    id: '',
    label: 'Bollywood',
  });

  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [duration, setDuration] = useState(180);
  const [lyrics, setLyrics] = useState('');

  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef(null);

  useModalLayer({
    isOpen,
    onEscape: onClose,
    canEscape: () => !submitting,
    containerRef: dialogRef,
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingSong) {
      setTitle(editingSong.title || '');
      setArtistSelection({
        id: editingSong.artist?._id || '',
        label: editingSong.artist?.name || '',
      });
      setAlbumSelection({
        id: editingSong.album?._id || '',
        label: editingSong.album?.title || '',
      });
      setGenreSelection({
        id: editingSong.genre || '',
        label: editingSong.genre || 'Bollywood',
      });
      setReleaseYear(editingSong.releaseYear || new Date().getFullYear());
      setDuration(editingSong.duration || 180);
      setLyrics(editingSong.lyrics || '');
      setAudioFile(null);
      setCoverFile(null);
    } else {
      setTitle('');
      setArtistSelection({ id: '', label: '' });
      setAlbumSelection({ id: '', label: '' });
      setGenreSelection({ id: '', label: 'Bollywood' });
      setReleaseYear(new Date().getFullYear());
      setDuration(180);
      setLyrics('');
      setAudioFile(null);
      setCoverFile(null);
    }
    setTitleExists(false);
    setUploadProgress(0);
  }, [editingSong, isOpen]);

  // Debounced live unique track title validation with request cancellation
  useEffect(() => {
    const trimmed = title.trim();
    if (!isOpen || !trimmed) {
      setTitleExists(false);
      setCheckingTitle(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCheckingTitle(true);
      try {
        const params = new URLSearchParams({ title: trimmed });
        if (editingSong?._id) params.append('excludeId', editingSong._id);
        const res = await adminApi.get(
          `/admin/songs/check-title?${params.toString()}`,
          { signal: controller.signal }
        );
        setTitleExists(Boolean(res.data.data?.exists));
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setTitleExists(false);
      } finally {
        if (!controller.signal.aborted) setCheckingTitle(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [title, editingSong, isOpen]);

  if (!isOpen) return null;

  const artistOptions = artists.map((a) => ({ id: a._id, label: a.name }));
  const albumOptions = albums.map((al) => ({ id: al._id, label: al.title }));
  const genreOptions = genres.map((g) => ({
    id: g.name || g,
    label: g.name || g,
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim()) return showToast('Track title is required.', 'error');
    if (titleExists) {
      return showToast(
        `A track titled "${title.trim()}" already exists. Please use a unique title.`,
        'error'
      );
    }
    if (!artistSelection.id && !artistSelection.label.trim()) {
      return showToast('Please select or type an artist name.', 'error');
    }
    if (!editingSong && !audioFile) {
      return showToast('Please select an audio file to upload.', 'error');
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());

      if (artistSelection.id) {
        formData.append('artistId', artistSelection.id);
      } else {
        formData.append('artistName', artistSelection.label.trim());
      }

      if (albumSelection.id) {
        formData.append('albumId', albumSelection.id);
      } else if (albumSelection.label.trim()) {
        formData.append('albumName', albumSelection.label.trim());
      } else {
        formData.append('albumId', '');
      }

      formData.append('genre', genreSelection.label.trim() || 'Bollywood');
      formData.append('releaseYear', releaseYear);
      formData.append('duration', duration);
      formData.append('lyrics', lyrics);

      if (audioFile) formData.append('audio', audioFile);
      if (coverFile) formData.append('cover', coverFile);

      if (editingSong) {
        await adminApi.put(`/admin/songs/${editingSong._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Track updated successfully!', 'success');
      } else {
        await adminApi.post('/admin/songs', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        });
        showToast('Track uploaded and metadata synced!', 'success');
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save track.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const modalContent = (
    <div
      onClick={() => !submitting && onClose?.()}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-[#081b29]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-track-modal-title"
    >
      <form
        ref={dialogRef}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-[#004558]/95 backdrop-blur-xl border border-[#007577]/60 shadow-[0_24px_64px_rgba(8,27,41,0.92)] animate-modal-pop"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#007577]/60 bg-[#004558]/95 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#081b29]/75 border border-[#007577] flex items-center justify-center text-[#8bd377]">
              <Music2 className="w-4 h-4" />
            </div>
            <h3
              id="upload-track-modal-title"
              className="text-base sm:text-lg font-bold text-white"
            >
              {editingSong ? 'Edit Track Metadata' : 'Upload New Track'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body (Guaranteed never to clip on any viewport) */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
            <div className="sm:col-span-1">
              <CoverUploader
                coverFile={coverFile}
                existingCoverUrl={editingSong?.coverUrl}
                onCoverSelect={setCoverFile}
              />
            </div>

            <div className="sm:col-span-2 space-y-4">
              {!editingSong && (
                <AudioDropzone
                  audioFile={audioFile}
                  onFileSelect={(file) => {
                    setAudioFile(file);
                    if (file && !title) {
                      setTitle(file.name.replace(/\.[^/.]+$/, ''));
                    }
                  }}
                  onDurationDetected={(sec) => setDuration(sec)}
                  uploadProgress={uploadProgress}
                />
              )}

              <div>
                <label className="block text-xs font-medium text-white/85 mb-1">
                  Track Title <span className="text-[#f9f871]">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter unique track title"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl sw-input text-sm ${
                      titleExists ? 'border-[#f9f871]' : ''
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {checkingTitle ? (
                      <Loader2 className="w-4 h-4 text-white/60 animate-spin" />
                    ) : title.trim() && titleExists ? (
                      <AlertCircle className="w-4 h-4 text-[#f9f871]" />
                    ) : title.trim() ? (
                      <CheckCircle2 className="w-4 h-4 text-[#8bd377]" />
                    ) : null}
                  </div>
                </div>
                {titleExists && (
                  <p className="text-xs text-[#f9f871] mt-1 font-medium">
                    A track with this title already exists. Please choose a unique title.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartCombobox
              label="Artist"
              required
              placeholder="Search existing or type new artist..."
              options={artistOptions}
              value={artistSelection}
              onChange={setArtistSelection}
            />

            <SmartCombobox
              label="Album (Optional)"
              placeholder="Search or type new album name..."
              options={albumOptions}
              value={albumSelection}
              onChange={setAlbumSelection}
              allowClear
            />

            <SmartCombobox
              label="Genre / Mood"
              required
              placeholder="Search or type new genre/mood..."
              options={genreOptions}
              value={genreSelection}
              onChange={setGenreSelection}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-white/85 mb-1">
                  Release Year
                </label>
                <input
                  type="number"
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-white/85 mb-1">
                  Duration (sec)
                </label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/85 mb-1">
              Track Lyrics (Optional)
            </label>
            <textarea
              rows="4"
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="Paste song lyrics here..."
              className="w-full px-3.5 py-2.5 rounded-xl sw-input text-sm"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-[#007577]/60 bg-[#081b29]/45 flex-shrink-0">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#081b29] hover:bg-[#007577]/55 border border-[#007577] text-xs sm:text-sm font-semibold text-white transition disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || titleExists || checkingTitle}
            className="px-6 py-2.5 rounded-xl sw-btn-primary text-xs sm:text-sm flex items-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? 'Saving...'
                : editingSong
                ? 'Save Changes'
                : 'Upload Track'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );

  return createPortal(modalContent, document.body);
}