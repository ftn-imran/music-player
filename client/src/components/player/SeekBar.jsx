import React, { useState, useRef } from 'react';
import { usePlayer } from '../../context/PlayerContext';

const formatTime = (sec = 0) => {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function SeekBar() {
  const { currentSong, currentTime, duration, seekTo } = usePlayer();
  const trackRef = useRef(null);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPercent, setHoverPercent] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const effectiveDuration = duration || currentSong?.duration || 0;
  const progressPercent =
    effectiveDuration > 0
      ? Math.min(100, (currentTime / effectiveDuration) * 100)
      : 0;

  const getPercentFromClientX = (clientX) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handleMouseMove = (e) => {
    const pct = getPercentFromClientX(e.clientX);
    setHoverPercent(pct * 100);
    setHoverTime(pct * effectiveDuration);
  };

  const handlePointerDown = (e) => {
    if (!effectiveDuration) return;
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pct = getPercentFromClientX(e.clientX);
    seekTo(pct * effectiveDuration);
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !effectiveDuration) return;
    const pct = getPercentFromClientX(e.clientX);
    seekTo(pct * effectiveDuration);
  };

  const handlePointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleKeyDown = (e) => {
    if (!effectiveDuration) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekTo(currentTime + 5);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekTo(currentTime - 5);
    } else if (e.key === 'Home') {
      e.preventDefault();
      seekTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      seekTo(effectiveDuration);
    }
  };

  return (
    <div className="flex items-center gap-2.5 sm:gap-3 w-full">
      <span className="text-[10px] sm:text-[11px] text-white/75 w-8 sm:w-9 text-right tabular-nums">
        {formatTime(currentTime)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={effectiveDuration > 0 ? 0 : -1}
        aria-label="Seek track position"
        aria-valuemin={0}
        aria-valuemax={Math.round(effectiveDuration)}
        aria-valuenow={Math.round(currentTime)}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverTime(null)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="group relative flex-1 h-1.5 bg-[#007577]/45 rounded-full cursor-pointer touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8bd377]"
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
          className="h-full rounded-full relative"
        >
          <span
            className={`absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#f9f871] border-2 border-[#081b29] shadow transition ${
              isDragging ? 'opacity-100 scale-110' : 'sm:opacity-0 group-hover:opacity-100'
            }`}
          />
        </div>
      </div>

      <span className="text-[10px] sm:text-[11px] text-white/75 w-8 sm:w-9 tabular-nums">
        {formatTime(effectiveDuration)}
      </span>
    </div>
  );
}