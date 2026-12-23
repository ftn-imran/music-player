import React, { useState, useEffect, useRef } from 'react';
import { X, Trash2, CheckCircle2 } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { DEFAULT_COVER } from '../../services/api';
import useModalLayer from '../../hooks/useModalLayer';

export default function RightDrawer() {
  const {
    currentSong,
    queue,
    playSong,
    removeFromQueue,
    rightDrawerOpen,
    setRightDrawerOpen,
    rightDrawerTab,
    setRightDrawerTab,
  } = usePlayer();
  const drawerRef = useRef(null);
  const [isMobileDrawer, setIsMobileDrawer] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1280 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)');
    const update = (e) => setIsMobileDrawer(e.matches);
    setIsMobileDrawer(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useModalLayer({
    isOpen: Boolean(rightDrawerOpen && isMobileDrawer),
    onEscape: () => setRightDrawerOpen(false),
    containerRef: drawerRef,
  });

  if (!rightDrawerOpen) return null;

  const drawerInner = (
    <div className="flex flex-col h-full select-none bg-[#081b29]">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#007577]/45">
        <div className="flex items-center gap-1 bg-[#004558]/80 p-1 rounded-xl border border-[#007577]/45">
          {['queue', 'lyrics', 'artist'].map((tab) => (
            <button
              key={tab}
              onClick={() => setRightDrawerTab(tab)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                rightDrawerTab === tab
                  ? 'bg-[#007577] text-[#f9f871] shadow-sm'
                  : 'text-white/70 hover:text-[#8bd377]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          onClick={() => setRightDrawerOpen(false)}
          className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#004558]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {rightDrawerTab === 'queue' && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/55 mb-2">
              Up Next ({queue.length})
            </p>
            {queue.length === 0 ? (
              <p className="text-xs text-white/60">
                Your playback queue is empty.
              </p>
            ) : (
              queue.map((song) => {
                const isActive = currentSong?._id === song._id;
                return (
                  <div
                    key={song._id}
                    className={`group flex items-center justify-between p-2 rounded-xl transition border ${
                      isActive
                        ? 'bg-[#004558] border-[#24a67f]'
                        : 'border-transparent hover:bg-[#004558]/60 hover:border-[#007577]/45'
                    }`}
                  >
                    <div
                      onClick={() => playSong(song, queue)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <img
                        src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
                        alt={song.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_COVER;
                        }}
                        className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold truncate ${
                            isActive ? 'text-[#8bd377]' : 'text-white'
                          }`}
                        >
                          {song.title}
                        </p>
                        <p className="text-[11px] text-white/65 truncate">
                          {song.artist?.name}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFromQueue(song._id)}
                      className="p-1 text-white/55 hover:text-[#f9f871] transition"
                      title="Remove from Queue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {rightDrawerTab === 'lyrics' && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8bd377] mb-3">
              Song Lyrics
            </p>
            {currentSong ? (
              <p className="text-sm text-white/85 whitespace-pre-line leading-relaxed">
                {currentSong.lyrics || 'No lyrics available for this track.'}
              </p>
            ) : (
              <p className="text-xs text-white/60">
                Play a track to view its lyrics.
              </p>
            )}
          </div>
        )}

        {rightDrawerTab === 'artist' && (
          <div>
            {currentSong?.artist ? (
              <div className="space-y-4">
                <img
                  src={currentSong.artist.avatarUrl || DEFAULT_COVER}
                  alt={currentSong.artist.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_COVER;
                  }}
                  className="w-full h-44 rounded-2xl object-cover border border-[#007577]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-base font-bold text-white">
                      {currentSong.artist.name}
                    </h4>
                    <CheckCircle2 className="w-4 h-4 text-[#8bd377]" />
                  </div>
                  <p className="text-xs text-[#f9f871] mt-0.5 font-medium">
                    Verified Artist
                  </p>
                </div>
                <p className="text-xs text-white/75 leading-relaxed">
                  {currentSong.artist.bio ||
                    'Official verified artist on SonicWave music server.'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-white/60">No active artist selected.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden xl:block w-72 border-l border-[#007577]/40 h-full flex-shrink-0">
        {drawerInner}
      </aside>

      <div
        className="fixed inset-0 z-50 xl:hidden flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-label="Queue, lyrics, and artist panel"
      >
        <div
          onClick={() => setRightDrawerOpen(false)}
          className="fixed inset-0 bg-[#081b29]/80 backdrop-blur-sm"
        />
        <aside
          ref={drawerRef}
          className="relative w-80 max-w-[85vw] border-l border-[#007577]/60 h-full z-10 shadow-2xl"
        >
          {drawerInner}
        </aside>
      </div>
    </>
  );
}