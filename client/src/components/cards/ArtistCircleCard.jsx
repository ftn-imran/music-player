// client/src/components/cards/ArtistCircleCard.jsx
import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { DEFAULT_COVER } from '../../services/api';

export default function ArtistCircleCard({ artist, onClick }) {
  return (
    <div
      onClick={onClick}
      className="group p-3 sm:p-4 rounded-2xl sw-card text-center cursor-pointer"
    >
      <div className="relative w-20 h-20 sm:w-28 sm:h-28 mx-auto rounded-full overflow-hidden mb-2.5 sm:mb-3 shadow-lg ring-2 ring-[#007577] group-hover:ring-[#8bd377] transition">
        <img
          src={artist.avatarUrl || DEFAULT_COVER}
          alt={artist.name}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_COVER;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>
      <div className="flex items-center justify-center gap-1">
        <h4 className="text-xs sm:text-sm font-semibold text-white truncate">
          {artist.name}
        </h4>
        {artist.verified && (
          <CheckCircle2 className="w-3.5 h-3.5 text-[#8bd377] flex-shrink-0" />
        )}
      </div>
      <p className="text-[11px] sm:text-xs text-white/65 mt-0.5">Artist</p>
    </div>
  );
}