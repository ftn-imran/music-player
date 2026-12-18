import React from 'react';
import { Volume2, Volume1, VolumeX } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';

export default function VolumeControl() {
  const { volume, isMuted, changeVolume, toggleMute } = usePlayer();
  const effectiveVol = isMuted ? 0 : volume;

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={toggleMute}
        className="p-1.5 text-white/75 hover:text-[#8bd377] transition"
        title="Mute / Unmute (M)"
      >
        {effectiveVol === 0 ? (
          <VolumeX className="w-4 h-4 text-[#f9f871]" />
        ) : effectiveVol < 0.5 ? (
          <Volume1 className="w-4 h-4" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>

      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={effectiveVol}
        onChange={(e) => changeVolume(parseFloat(e.target.value))}
        className="w-20 lg:w-24 h-1.5 sw-range"
      />
    </div>
  );
}