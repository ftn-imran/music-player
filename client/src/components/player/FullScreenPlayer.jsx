import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Minimize2, Heart, Mic2, Disc, ListMusic, Loader2 } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_COVER } from '../../services/api';
import useModalLayer from '../../hooks/useModalLayer';
import SeekBar from './SeekBar';
import PlayerControls from './PlayerControls';
import VolumeControl from './VolumeControl';

export default function FullScreenPlayer() {
  const { currentSong, queue, playSong, isFullScreen, setIsFullScreen } =
    usePlayer();
  const { user, isSongLiked, isLikePending, toggleLikeSong } = useAuth();
  const [mobileView, setMobileView] = useState('art');
  const overlayRef = useRef(null);

  useModalLayer({
    isOpen: Boolean(isFullScreen && currentSong),
    onEscape: () => setIsFullScreen(false),
    containerRef: overlayRef,
  });

  if (!isFullScreen || !currentSong) return null;

  const cover =
    currentSong.coverUrl || currentSong.album?.coverUrl || DEFAULT_COVER;
  const liked = isSongLiked(currentSong._id);
  const likeBusy = isLikePending(currentSong._id);

  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Full screen player"
      className="fixed inset-0 z-[9980] bg-[#081b29] flex flex-col justify-between px-5 py-5 sm:p-8 md:p-12 overflow-hidden h-[100dvh]"
    >
      <div
        style={{ backgroundImage: `url("${cover.replace(/"/g, '%22')}")` }}
        className="fixed inset-0 bg-cover bg-center blur-2xl sm:blur-3xl opacity-30 scale-125 pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-t from-[#081b29] via-[#081b29]/80 to-[#004558]/50 pointer-events-none" />

      {/* Top Bar */}
      <div className="relative z-10 grid grid-cols-3 items-center gap-2 flex-shrink-0">
        <div className="min-w-0">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-widest text-[#8bd377] font-bold">
            Now Playing
          </p>
          <p className="text-xs sm:text-sm text-white/80 truncate">
            {currentSong.album?.title || currentSong.genre}
          </p>
        </div>

        <div className="flex justify-center">
          <div className="flex lg:hidden items-center gap-1 bg-[#004558]/80 border border-[#007577]/60 p-1 rounded-full">
            <button
              onClick={() => setMobileView('art')}
              className={`p-2 rounded-full transition ${
                mobileView === 'art'
                  ? 'bg-[#24a67f] text-[#081b29]'
                  : 'text-white/75'
              }`}
              title="Artwork"
            >
              <Disc className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileView('lyrics')}
              className={`p-2 rounded-full transition ${
                mobileView === 'lyrics'
                  ? 'bg-[#24a67f] text-[#081b29]'
                  : 'text-white/75'
              }`}
              title="Lyrics"
            >
              <Mic2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileView('queue')}
              className={`p-2 rounded-full transition ${
                mobileView === 'queue'
                  ? 'bg-[#24a67f] text-[#081b29]'
                  : 'text-white/75'
              }`}
              title="Queue"
            >
              <ListMusic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={() => setIsFullScreen(false)}
            className="p-2.5 rounded-full bg-[#004558]/80 hover:bg-[#007577] border border-[#007577] text-white transition"
            title="Minimize Player"
          >
            <Minimize2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Content */}
      <div className="relative z-10 flex-1 flex items-center justify-center max-w-5xl mx-auto w-full my-4 min-h-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center w-full">
          <div
            className={`${
              mobileView === 'art' ? 'flex' : 'hidden lg:flex'
            } justify-center`}
          >
            <img
              src={cover}
              alt={currentSong.title}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_COVER;
              }}
              className="w-64 h-64 sm:w-80 sm:h-80 rounded-3xl object-cover shadow-2xl border border-[#007577]/70"
            />
          </div>

          <div
            className={`${
              mobileView === 'lyrics' ? 'block' : 'hidden lg:block'
            } bg-[#004558]/60 backdrop-blur-md border border-[#007577]/60 rounded-2xl p-5 sm:p-6 max-h-[50dvh] lg:max-h-80 overflow-y-auto`}
          >
            <div className="flex items-center gap-2 text-[#8bd377] text-xs font-bold uppercase tracking-wider mb-3">
              <Mic2 className="w-4 h-4" /> Lyrics
            </div>
            <p className="text-white/90 whitespace-pre-line leading-relaxed text-sm sm:text-base">
              {currentSong.lyrics || 'No lyrics available for this track yet.'}
            </p>
          </div>

          {mobileView === 'queue' && (
            <div className="lg:hidden bg-[#004558]/65 backdrop-blur-md border border-[#007577]/60 rounded-2xl p-4 max-h-[50dvh] overflow-y-auto space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#8bd377] mb-2">
                Up Next ({queue.length})
              </p>
              {queue.map((song) => (
                <div
                  key={song._id}
                  onClick={() => playSong(song, queue)}
                  className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition ${
                    song._id === currentSong._id
                      ? 'bg-[#007577]/70 border border-[#8bd377]'
                      : 'hover:bg-[#007577]/35'
                  }`}
                >
                  <img
                    src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
                    alt={song.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_COVER;
                    }}
                    className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">
                      {song.title}
                    </p>
                    <p className="text-[11px] text-white/70 truncate">
                      {song.artist?.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 max-w-4xl mx-auto w-full space-y-3.5 sm:space-y-4 pb-2 flex-shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-2xl font-bold text-white truncate">
              {currentSong.title}
            </h2>
            <p className="text-xs sm:text-sm text-white/75 truncate mt-0.5">
              {currentSong.artist?.name}
            </p>
          </div>
          {user && (
            <button
              disabled={likeBusy}
              onClick={() => toggleLikeSong(currentSong)}
              aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
              className={`p-2 rounded-full flex-shrink-0 transition disabled:opacity-50 ${
                liked ? 'text-[#f9f871]' : 'text-white/70 hover:text-[#f9f871]'
              }`}
            >
              {likeBusy ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Heart className={`w-6 h-6 ${liked ? 'fill-[#f9f871]' : ''}`} />
              )}
            </button>
          )}
        </div>

        <SeekBar />

        <div className="grid grid-cols-1 sm:grid-cols-3 items-center pt-1">
          <div className="hidden sm:block" />
          <div className="flex justify-center w-full">
            <PlayerControls size="large" />
          </div>
          <div className="hidden sm:flex justify-end">
            <VolumeControl />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}