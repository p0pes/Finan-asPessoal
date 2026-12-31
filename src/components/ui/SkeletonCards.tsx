'use client';

import React from 'react';

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="mt-6 space-y-5 animate-pulse">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 space-y-3"
          >
            <div className="h-3.5 w-28 rounded bg-[#E6DDD4]" />
            <div className="h-8 w-36 rounded bg-[#E6DDD4]" />
            <div className="h-3 w-44 rounded bg-[#ECE2D7]" />
          </div>
        ))}
      </div>
      <div className="rounded-[10px] border border-[#D8CECA] bg-[#FAF5EE] p-6 h-64">
        <div className="h-4 w-48 rounded bg-[#E6DDD4] mb-4" />
        <div className="h-44 w-full rounded bg-[#ECE2D7]/70" />
      </div>
    </div>
  );
}
