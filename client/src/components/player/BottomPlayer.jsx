import React from 'react';
import {
  Heart,
  Mic2,
  ListMusic,
  Maximize2,
  UserCheck,
  Play,
  Pause,
  SkipForward,
  Loader2,
} from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_COVER } from '../../services/api';
import PlayerControls from './PlayerControls';
import SeekBar from './SeekBar';
import VolumeControl from './VolumeControl';

export default function BottomPlayer() {
  const {
    currentSong,
    isPlaying,
    isBuffering,
    togglePlay,
    playNext,
    currentTime,
    duration,
    rightDrawerOpen,
    setRightDrawerOpen,
    rightDrawerTab,
    setRightDrawerTab,
    setIsFullScreen,
  } = usePlayer();
  const { user, isSongLiked, isLikePending, toggleLikeSong } = useAuth();

  const openDrawerTab = (tab) => {
    if (rightDrawerOpen && rightDrawerTab === tab) {
      setRightDrawerOpen(false);
    } else {
      setRightDrawerTab(tab);
      setRightDrawerOpen(true);
    }
  };

  if (!currentSong) {
    return (
      <div className="hidden md:flex h-16 sw-player-dock px-6 items-center justify-between text-xs text-white/70">
        <span>Select any track to start streaming</span>
        <span>Shortcuts: Space (Play/Pause) • M (Mute) • Arrow Keys (Seek)</span>
      </div>
    );
  }

  const liked = isSongLiked(currentSong._id);
  const likeBusy = isLikePending(currentSong._id);
  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer className="relative sw-player-dock px-3 sm:px-6 h-16 md:h-24 flex items-center justify-between gap-3 z-30">
      {/* Mobile Top Progress Bar */}
      <div className="md:hidden absolute top-0 left-0 right-0 h-1 bg-[#007577]/45">
        <div
          style={{
            width: `${progressPercent}%`,
            background: 'linear-gradient(90deg, #24a67f, #8bd377)',
          }}
          className="h-full"
        />
      </div>

      {/* Left: Active Track Info */}
      <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-initial md:w-1/4">
        <img
          src={currentSong.coverUrl || currentSong.album?.coverUrl || DEFAULT_COVER}
          alt={currentSong.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_COVER;
          }}
          onClick={() => setIsFullScreen(true)}
          className="w-11 h-11 md:w-14 md:h-14 rounded-xl object-cover cursor-pointer hover:scale-105 transition shadow-md flex-shrink-0 border border-[#007577]"
        />
        <div
          onClick={() => setIsFullScreen(true)}
          className="min-w-0 flex-1 cursor-pointer"
        >
          <h4 className="text-xs sm:text-sm font-semibold text-white truncate">
            {currentSong.title}
          </h4>
          <p className="text-[11px] sm:text-xs text-white/70 truncate">
            {currentSong.artist?.name}
          </p>
        </div>
        {user && (
          <button
            disabled={likeBusy}
            onClick={() => toggleLikeSong(currentSong)}
            className={`p-1.5 rounded-full transition flex-shrink-0 disabled:opacity-50 ${
              liked ? 'text-[#f9f871]' : 'text-white/65 hover:text-[#f9f871]'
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
      </div>

      {/* Mobile Compact Controls */}
      <div className="flex md:hidden items-center gap-1.5 flex-shrink-0">
        <button
          onClick={togglePlay}
          className="w-9 h-9 rounded-full bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] flex items-center justify-center shadow transition"
          title="Play / Pause"
        >
          {isBuffering ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#081b29]" />
          ) : isPlaying ? (
            <Pause className="w-4 h-4 fill-[#081b29]" />
          ) : (
            <Play className="w-4 h-4 fill-[#081b29] ml-0.5" />
          )}
        </button>
        <button
          onClick={playNext}
          className="p-2 text-white/85 hover:text-[#8bd377]"
          title="Next"
        >
          <SkipForward className="w-4 h-4 fill-current" />
        </button>
        <button
          onClick={() => openDrawerTab('queue')}
          className={`p-2 rounded-lg ${
            rightDrawerOpen ? 'text-[#f9f871]' : 'text-white/70'
          }`}
          title="Queue & Lyrics"
        >
          <ListMusic className="w-4 h-4" />
        </button>
      </div>

      {/* Desktop Center Controls */}
      <div className="hidden md:flex flex-col items-center max-w-xl w-2/4 gap-1.5">
        <PlayerControls />
        <SeekBar />
      </div>

      {/* Desktop Right Controls */}
      <div className="hidden md:flex items-center justify-end gap-1.5 lg:gap-2 w-1/4">
        <button
          onClick={() => openDrawerTab('lyrics')}
          className={`p-2 rounded-lg transition ${
            rightDrawerOpen && rightDrawerTab === 'lyrics'
              ? 'text-[#f9f871] bg-[#007577]/75'
              : 'text-white/75 hover:text-[#8bd377]'
          }`}
          title="Lyrics"
        >
          <Mic2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => openDrawerTab('queue')}
          className={`p-2 rounded-lg transition ${
            rightDrawerOpen && rightDrawerTab === 'queue'
              ? 'text-[#f9f871] bg-[#007577]/75'
              : 'text-white/75 hover:text-[#8bd377]'
          }`}
          title="Up Next Queue"
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <button
          onClick={() => openDrawerTab('artist')}
          className={`hidden lg:inline-flex p-2 rounded-lg transition ${
            rightDrawerOpen && rightDrawerTab === 'artist'
              ? 'text-[#f9f871] bg-[#007577]/75'
              : 'text-white/75 hover:text-[#8bd377]'
          }`}
          title="Artist Info"
        >
          <UserCheck className="w-4 h-4" />
        </button>

        <div className="hidden lg:block">
          <VolumeControl />
        </div>

        <button
          onClick={() => setIsFullScreen(true)}
          className="p-2 text-white/75 hover:text-[#8bd377] transition"
          title="Full Screen Player"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
}