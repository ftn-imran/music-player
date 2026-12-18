import React, { useState } from 'react';
import { usePlayer } from '../../context/PlayerContext';

const formatTime = (sec = 0) => {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function SeekBar() {
  const { currentTime, duration, seekTo } = usePlayer();
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPercent, setHoverPercent] = useState(0);

  const progressPercent =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPercent(pct * 100);
    setHoverTime(pct * (duration || 0));
  };

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    seekTo(pct * (duration || 0));
  };

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 w-full">
      <span className="text-[10px] sm:text-[11px] text-white/75 w-8 sm:w-9 text-right tabular-nums">
        {formatTime(currentTime)}
      </span>

      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverTime(null)}
        onClick={handleClick}
        className="group relative flex-1 h-1.5 bg-[#007577]/45 rounded-full cursor-pointer"
      >
        {hoverTime !== null && (
          <div
            style={{ left: `${hoverPercent}%` }}
            className="hidden sm:block absolute -top-7 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#081b29] text-[10px] text-[#f9f871] border border-[#007577] pointer-events-none"
          >
            {formatTime(hoverTime)}
          </div>
        )}

        <div
          style={{
            width: `${progressPercent}%`,
            background: 'linear-gradient(90deg, #24a67f, #8bd377)',
          }}
          className="h-full rounded-full relative transition-all"
        >
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#f9f871] border-2 border-[#081b29] shadow sm:opacity-0 group-hover:opacity-100 transition" />
        </div>
      </div>

      <span className="text-[10px] sm:text-[11px] text-white/75 w-8 sm:w-9 tabular-nums">
        {formatTime(duration)}
      </span>
    </div>
  );
}