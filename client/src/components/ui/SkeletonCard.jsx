import React from 'react';

export default function SkeletonCard({ count = 6, type = 'card' }) {
  if (type === 'hero') {
    return (
      <div className="w-full rounded-2xl sm:rounded-3xl bg-[#004558]/50 border border-[#007577]/45 p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 animate-pulse">
        <div className="w-36 h-36 sm:w-40 sm:h-40 md:w-44 md:h-44 rounded-2xl bg-[#007577]/55 flex-shrink-0" />
        <div className="w-full flex-1 space-y-3 flex flex-col items-center sm:items-start">
          <div className="w-28 h-6 rounded-full bg-[#007577]/55" />
          <div className="w-3/4 max-w-md h-8 sm:h-10 rounded-lg bg-[#007577]/65" />
          <div className="w-40 h-4 rounded bg-[#007577]/45" />
          <div className="w-32 h-10 rounded-full bg-[#007577]/60 mt-1" />
        </div>
      </div>
    );
  }

  if (type === 'detail') {
    return (
      <div className="space-y-6 sm:space-y-8 pb-10">
        <div className="p-5 sm:p-8 rounded-3xl bg-[#004558]/50 border border-[#007577]/45 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 animate-pulse">
          <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl bg-[#007577]/55 flex-shrink-0" />
          <div className="w-full flex-1 space-y-3 flex flex-col items-center sm:items-start">
            <div className="w-28 h-4 rounded bg-[#007577]/50" />
            <div className="w-2/3 max-w-sm h-9 rounded-lg bg-[#007577]/65" />
            <div className="w-44 h-4 rounded bg-[#007577]/45" />
            <div className="w-32 h-10 rounded-full bg-[#007577]/60 mt-1" />
          </div>
        </div>
        <SkeletonCard count={count} type="row" />
      </div>
    );
  }

  if (type === 'artist') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="p-3 sm:p-4 rounded-2xl bg-[#004558]/50 border border-[#007577]/35 animate-pulse flex flex-col items-center"
          >
            <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full bg-[#007577]/55 mb-2.5 sm:mb-3" />
            <div className="w-3/4 h-3.5 rounded bg-[#007577]/65 mb-1.5" />
            <div className="w-1/2 h-3 rounded bg-[#007577]/45" />
          </div>
        ))}
      </div>
    );
  }

  if (type === 'row') {
    return (
      <div className="space-y-1.5">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-[#004558]/50 border border-[#007577]/35 animate-pulse"
          >
            <div className="flex items-center gap-2.5 sm:gap-3.5">
              <div className="w-5 sm:w-7 h-4 rounded bg-[#007577]/40" />
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-[#007577]/55" />
              <div className="space-y-2">
                <div className="w-28 sm:w-44 h-3.5 rounded bg-[#007577]/65" />
                <div className="w-20 sm:w-28 h-3 rounded bg-[#007577]/45" />
              </div>
            </div>
            <div className="w-8 sm:w-10 h-3 rounded bg-[#007577]/55" />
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
          className="p-3 sm:p-3.5 rounded-2xl bg-[#004558]/50 border border-[#007577]/35 animate-pulse"
        >
          <div className="w-full aspect-square rounded-xl bg-[#007577]/55 mb-2.5 sm:mb-3" />
          <div className="w-3/4 h-4 bg-[#007577]/65 rounded mb-2" />
          <div className="w-1/2 h-3 bg-[#007577]/45 rounded" />
        </div>
      ))}
    </div>
  );
}