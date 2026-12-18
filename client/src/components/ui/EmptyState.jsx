import React from 'react';
import { Music } from 'lucide-react';

export default function EmptyState({ title, subtitle, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center rounded-3xl bg-[#004558]/55 border border-[#007577]/50">
      <div className="w-16 h-16 rounded-full bg-[#007577] border border-[#24a67f] flex items-center justify-center mb-4 text-[#f9f871] shadow-lg">
        <Music className="w-8 h-8" />
      </div>
      <h3 className="text-base sm:text-lg font-bold text-white mb-1">{title}</h3>
      <p className="text-xs sm:text-sm text-white/70 max-w-md mb-6">{subtitle}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-6 py-2.5 rounded-full bg-[#24a67f] hover:bg-[#8bd377] text-[#081b29] font-bold text-xs sm:text-sm transition shadow-md"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}