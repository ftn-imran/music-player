import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Loader2,
} from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';

export default function PlayerControls({ size = 'default' }) {
  const {
    currentSong,
    isPlaying,
    isBuffering,
    togglePlay,
    playNext,
    playPrev,
    isShuffle,
    setIsShuffle,
    repeatMode,
    cycleRepeatMode,
  } = usePlayer();

  const isLarge = size === 'large';

  return (
    <div className="w-full flex items-center justify-center gap-5 sm:gap-6 mx-auto">
      <button
        onClick={() => setIsShuffle((prev) => !prev)}
        className={`p-2 rounded-full transition flex items-center justify-center ${
          isShuffle ? 'text-[#f9f871]' : 'text-white/65 hover:text-[#8bd377]'
        }`}
        title="Shuffle"
      >
        <Shuffle className={isLarge ? 'w-5 h-5' : 'w-4 h-4'} />
      </button>

      <button
        onClick={playPrev}
        disabled={!currentSong}
        className="p-2 text-white/85 hover:text-[#8bd377] disabled:opacity-40 transition flex items-center justify-center"
        title="Previous"
      >
        <SkipBack className={`${isLarge ? 'w-6 h-6' : 'w-5 h-5'} fill-current`} />
      </button>

      <button
        onClick={togglePlay}
        disabled={!currentSong}
        className={`${
          isLarge ? 'w-14 h-14' : 'w-10 h-10'
        } rounded-full bg-[#24a67f] hover:bg-[#8bd377] hover:shadow-[0_0_22px_rgba(139,211,119,0.5)] hover:scale-105 active:scale-95 text-[#081b29] flex items-center justify-center shadow-lg disabled:opacity-40 transition flex-shrink-0`}
        title="Play / Pause (Space)"
      >
        {isBuffering ? (
          <Loader2
            className={`${isLarge ? 'w-6 h-6' : 'w-5 h-5'} animate-spin text-[#081b29]`}
          />
        ) : isPlaying ? (
          <Pause className={`${isLarge ? 'w-6 h-6' : 'w-5 h-5'} fill-[#081b29]`} />
        ) : (
          <Play
            className={`${isLarge ? 'w-6 h-6' : 'w-5 h-5'} fill-[#081b29] ml-0.5`}
          />
        )}
      </button>

      <button
        onClick={playNext}
        disabled={!currentSong}
        className="p-2 text-white/85 hover:text-[#8bd377] disabled:opacity-40 transition flex items-center justify-center"
        title="Next"
      >
        <SkipForward className={`${isLarge ? 'w-6 h-6' : 'w-5 h-5'} fill-current`} />
      </button>

      <button
        onClick={cycleRepeatMode}
        className={`p-2 rounded-full transition flex items-center justify-center ${
          repeatMode !== 'off'
            ? 'text-[#f9f871]'
            : 'text-white/65 hover:text-[#8bd377]'
        }`}
        title={`Repeat: ${repeatMode}`}
      >
        {repeatMode === 'one' ? (
          <Repeat1 className={isLarge ? 'w-5 h-5' : 'w-4 h-4'} />
        ) : (
          <Repeat className={isLarge ? 'w-5 h-5' : 'w-4 h-4'} />
        )}
      </button>
    </div>
  );
}