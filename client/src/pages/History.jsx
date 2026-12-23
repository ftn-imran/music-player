import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History as HistoryIcon, Play, Trash2, Clock } from 'lucide-react';
import api, { DEFAULT_COVER, extractClientError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import SkeletonCard from '../components/ui/SkeletonCard';
import EmptyState from '../components/ui/EmptyState';
import ConfirmModal from '../components/ui/ConfirmModal';

const formatPlayedTimestamp = (isoDate) => {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;

  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export default function History() {
  const { user } = useAuth();
  const { currentSong, playSong, togglePlay } = usePlayer();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const [entryToRemove, setEntryToRemove] = useState(null);
  const [removingEntry, setRemovingEntry] = useState(false);

  useEffect(() => {
    if (!user) {
      setEntries([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const res = await api.get('/history?limit=60', {
          signal: controller.signal,
        });
        setEntries(res.data.data || []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        showToast(extractClientError(err, 'Failed to load play history.'), 'error');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    fetchHistory();
    return () => controller.abort();
  }, [user, showToast]);

  const handleConfirmRemoveEntry = async () => {
    if (!entryToRemove) return;
    setRemovingEntry(true);
    try {
      await api.delete(`/history/${entryToRemove._id}`);
      setEntries((prev) =>
        prev.filter((item) => item._id !== entryToRemove._id)
      );
      setEntryToRemove(null);
      showToast('Track removed from history.', 'info');
    } catch (err) {
      showToast(
        extractClientError(err, 'Could not remove history entry.'),
        'error'
      );
    } finally {
      setRemovingEntry(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await api.delete('/history');
      setEntries([]);
      setClearModalOpen(false);
      showToast('Play history cleared.', 'info');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to clear history.'), 'error');
    } finally {
      setClearing(false);
    }
  };

  if (!user) {
    return (
      <div className="animate-page-enter">
        <EmptyState
          title="Sign in to track your Play History"
          subtitle="Your recently played tracks with timestamps are automatically saved when you are signed in."
          actionLabel="Sign In"
          onAction={() => navigate('/auth')}
        />
      </div>
    );
  }

  const allSongs = entries.map((e) => e.song).filter(Boolean);

  return (
    <div className="space-y-6 pb-10 animate-page-enter">
      <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-[#004558]/90 via-[#004558]/70 to-[#081b29] border border-[#007577]/65 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-xl">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#007577]/55 border border-[#8bd377]/55 flex items-center justify-center text-[#f9f871] shadow-lg flex-shrink-0">
            <HistoryIcon className="w-12 h-12" />
          </div>
          <div className="space-y-1.5">
            <span className="text-xs uppercase tracking-widest text-[#8bd377] font-bold">
              Listening Activity
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">
              Play History
            </h1>
            <p className="text-xs sm:text-sm text-white/75">
              {entries.length} recently played{' '}
              {entries.length === 1 ? 'track' : 'tracks'}
            </p>
            {allSongs.length > 0 && (
              <div className="pt-1">
                <button
                  onClick={() => playSong(allSongs[0], allSongs)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full sw-btn-primary text-xs sm:text-sm"
                >
                  <Play className="w-4 h-4 fill-current" /> Replay History
                </button>
              </div>
            )}
          </div>
        </div>

        {entries.length > 0 && (
          <button
            onClick={() => setClearModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl sw-btn-warning text-xs font-bold flex-shrink-0"
          >
            <Trash2 className="w-4 h-4" /> Clear History
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonCard count={6} type="row" />
      ) : entries.length === 0 ? (
        <EmptyState
          title="Your listening history is empty"
          subtitle="Start playing any track across SonicWave and it will appear here with timestamps."
          actionLabel="Discover Music"
          onAction={() => navigate('/explore')}
        />
      ) : (
        <div className="space-y-1.5">
          {entries.map((entry) => {
            const song = entry.song;
            if (!song) return null;
            const isCurrent = currentSong?._id === song._id;

            return (
              <div
                key={entry._id}
                onClick={() =>
                  isCurrent ? togglePlay() : playSong(song, allSongs)
                }
                className={`group flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 rounded-2xl border transition cursor-pointer ${
                  isCurrent
                    ? 'bg-[#004558] border-[#24a67f]'
                    : 'bg-[#004558]/45 hover:bg-[#004558]/80 border-[#007577]/35 hover:border-[#8bd377]/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <img
                    src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
                    alt={song.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_COVER;
                    }}
                    className="w-11 h-11 rounded-xl object-cover flex-shrink-0 bg-[#081b29]"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        isCurrent ? 'text-[#8bd377]' : 'text-white'
                      }`}
                    >
                      {song.title}
                    </p>
                    <p className="text-[11px] sm:text-xs text-white/65 truncate">
                      {song.artist?.name || 'Unknown Artist'}
                      {song.album?.title ? ` • ${song.album.title}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8bd377] tabular-nums font-medium">
                    <Clock className="w-3.5 h-3.5 text-[#f9f871] hidden sm:inline" />
                    {formatPlayedTimestamp(entry.playedAt)}
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEntryToRemove(entry);
                    }}
                    className="p-1.5 rounded-lg text-white/55 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition"
                    title="Remove from History"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clear All History Confirmation */}
      <ConfirmModal
        isOpen={clearModalOpen}
        title="Clear Play History?"
        message="This will permanently clear all tracks from your listening history."
        confirmLabel="Confirm Clear"
        cancelLabel="Cancel"
        variant="warning"
        loading={clearing}
        onCancel={() => setClearModalOpen(false)}
        onConfirm={handleClearAll}
      />

      {/* Remove Single History Track Confirmation */}
      <ConfirmModal
        isOpen={Boolean(entryToRemove)}
        title="Remove Track from History?"
        message="Remove this listening record from your Play History?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        variant="warning"
        targetItem={
          entryToRemove?.song
            ? {
                label: entryToRemove.song.title,
                sublabel: entryToRemove.song.artist?.name || 'Unknown Artist',
                image:
                  entryToRemove.song.coverUrl ||
                  entryToRemove.song.album?.coverUrl ||
                  DEFAULT_COVER,
                shape: 'square',
              }
            : null
        }
        loading={removingEntry}
        onCancel={() => setEntryToRemove(null)}
        onConfirm={handleConfirmRemoveEntry}
      />
    </div>
  );
}