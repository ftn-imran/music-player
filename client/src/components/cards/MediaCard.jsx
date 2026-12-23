import React from 'react';
import { Play } from 'lucide-react';
import { DEFAULT_COVER } from '../../services/api';

export default function MediaCard({ title, subtitle, coverUrl, onClick, onPlay }) {
  return (
    <div
      onClick={onClick}
      className="group relative p-3 sm:p-3.5 rounded-2xl bg-[#004558]/70 hover:bg-[#004558] border border-[#007577]/45 hover:border-[#8bd377]/70 transition-[background-color,border-color,transform] duration-300 cursor-pointer"
    >
      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#081b29] mb-2.5 sm:mb-3 shadow-lg">
        <img
          src={coverUrl || DEFAULT_COVER}
          alt={title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_COVER;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        {onPlay && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
            className="absolute bottom-2.5 right-2.5 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] flex items-center justify-center shadow-xl sm:translate-y-3 sm:opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-[transform,opacity,background-color] duration-300"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#081b29] ml-0.5" />
          </button>
        )}
      </div>
      <h4 className="text-xs sm:text-sm font-semibold text-white truncate">{title}</h4>
      <p className="text-[11px] sm:text-xs text-white/65 truncate mt-0.5">{subtitle}</p>
    </div>
  );
}