import React from 'react';

export default function SkeletonCard({ count = 6, type = 'card' }) {
  if (type === 'row') {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl bg-[#004558]/50 border border-[#007577]/35 animate-pulse"
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-[#007577]/55" />
              <div className="space-y-2">
                <div className="w-28 sm:w-40 h-3.5 sm:h-4 rounded bg-[#007577]/65" />
                <div className="w-20 sm:w-24 h-3 rounded bg-[#007577]/45" />
              </div>
            </div>
            <div className="w-10 sm:w-12 h-3 rounded bg-[#007577]/55" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="p-3 sm:p-4 rounded-2xl bg-[#004558]/50 border border-[#007577]/35 animate-pulse"
        >
          <div className="w-full aspect-square rounded-xl bg-[#007577]/55 mb-3" />
          <div className="w-3/4 h-4 bg-[#007577]/65 rounded mb-2" />
          <div className="w-1/2 h-3 bg-[#007577]/45 rounded" />
        </div>
      ))}
    </div>
  );
}