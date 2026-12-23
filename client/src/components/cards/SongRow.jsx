import React, { useState, useRef, useEffect } from 'react';
import { Play, Heart, Plus, ListPlus, Trash2, Loader2 } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_COVER, extractClientError } from '../../services/api';

const formatDuration = (sec = 0) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function SongRow({
  song,
  index,
  songList,
  onRemoveFromPlaylist,
  removing = false,
}) {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue } = usePlayer();
  const { user, isSongLiked, isLikePending, toggleLikeSong, playlists, addSongToPlaylist } = useAuth();
  const { showToast } = useToast();
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false);
  const [addingPlaylistId, setAddingPlaylistId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!showPlaylistMenu) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowPlaylistMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowPlaylistMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showPlaylistMenu]);

  if (!song?._id) return null;

  const isCurrent = currentSong?._id === song._id;
  const liked = isSongLiked(song._id);
  const likeBusy = isLikePending(song._id);
  const openMenuDown = index < 2;

  const handlePlayClick = () => {
    if (isCurrent) togglePlay();
    else playSong(song, songList);
  };

  const handleAddToQueue = () => {
    const added = addToQueue(song);
    if (added) {
      showToast(`Added "${song.title}" to queue.`, 'info');
    } else {
      showToast(`"${song.title}" is already in the queue.`, 'info');
    }
  };

  const handleAddToPlaylist = async (pl) => {
    if (addingPlaylistId) return;
    setAddingPlaylistId(pl._id);
    try {
      await addSongToPlaylist(pl._id, song._id);
      setShowPlaylistMenu(false);
      showToast(`Added "${song.title}" to "${pl.name}".`, 'success');
    } catch (err) {
      showToast(extractClientError(err, 'Failed to add track to playlist.'), 'error');
    } finally {
      setAddingPlaylistId(null);
    }
  };

  return (
    <div
      onClick={handlePlayClick}
      className={`group relative flex items-center justify-between px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl transition cursor-pointer ${
        isCurrent
          ? 'bg-[#004558] border border-[#24a67f]'
          : 'hover:bg-[#004558]/60 border border-transparent hover:border-[#007577]/40'
      }`}
    >
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 pr-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePlayClick();
          }}
          className="w-5 sm:w-7 flex items-center justify-center text-xs sm:text-sm text-white/65 flex-shrink-0"
        >
          {isCurrent && isPlaying ? (
            <div className="flex items-end gap-0.5 h-3.5 sm:h-4">
              <span className="w-0.5 sm:w-1 h-full origin-bottom bg-[#8bd377] animate-equalizer" />
              <span className="w-0.5 sm:w-1 h-full origin-bottom bg-[#f9f871] animate-equalizer [animation-delay:0.2s]" />
              <span className="w-0.5 sm:w-1 h-full origin-bottom bg-[#24a67f] animate-equalizer [animation-delay:0.4s]" />
            </div>
          ) : (
            <>
              <span
                className={`group-hover:hidden ${
                  isCurrent ? 'text-[#f9f871] font-bold' : ''
                }`}
              >
                {index + 1}
              </span>
              <span className="hidden group-hover:inline-flex text-[#8bd377]">
                <Play className="w-4 h-4 fill-current" />
              </span>
            </>
          )}
        </button>

        <img
          src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
          alt={song.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_COVER;
          }}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg object-cover flex-shrink-0 bg-[#004558]"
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
          </p>
        </div>
      </div>

      <div className="hidden md:block flex-1 px-4 truncate text-xs text-white/65">
        {song.album?.title || song.genre || 'Single'}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1 sm:gap-2.5 flex-shrink-0"
      >
        {user && (
          <button
            disabled={likeBusy}
            onClick={() => toggleLikeSong(song)}
            className={`p-1.5 rounded-full transition disabled:opacity-50 ${
              liked
                ? 'text-[#f9f871]'
                : 'text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#f9f871]'
            }`}
            title="Like Song"
            aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
          >
            {likeBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Heart className={`w-4 h-4 ${liked ? 'fill-[#f9f871]' : ''}`} />
            )}
          </button>
        )}

        <button
          onClick={handleAddToQueue}
          className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#8bd377] transition"
          title="Add to Queue"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        {user && playlists.length > 0 && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowPlaylistMenu((prev) => !prev)}
              className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#8bd377] transition"
              title="Add to Playlist"
            >
              <Plus className="w-4 h-4" />
            </button>

            {showPlaylistMenu && (
              <div
                className={`absolute right-0 z-30 w-44 sm:w-48 max-h-56 overflow-y-auto rounded-xl bg-[#004558] border border-[#007577] shadow-xl py-1.5 ${
                  openMenuDown ? 'top-8' : 'bottom-8'
                }`}
              >
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  Add to Playlist
                </p>
                {playlists.map((pl) => (
                  <button
                    key={pl._id}
                    disabled={Boolean(addingPlaylistId)}
                    onClick={() => handleAddToPlaylist(pl)}
                    className="w-full text-left px-3 py-1.5 text-xs text-white hover:bg-[#007577] hover:text-[#f9f871] truncate disabled:opacity-50"
                  >
                    {addingPlaylistId === pl._id ? 'Adding...' : pl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onRemoveFromPlaylist && (
          <button
            disabled={removing}
            onClick={() => onRemoveFromPlaylist(song._id)}
            className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#f9f871] transition disabled:opacity-50"
            title="Remove from Playlist"
            aria-label="Remove from Playlist"
          >
            {removing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        )}

        <span className="text-[11px] sm:text-xs text-white/65 w-8 sm:w-10 text-right tabular-nums">
          {formatDuration(song.duration)}
        </span>
      </div>
    </div>
  );
}