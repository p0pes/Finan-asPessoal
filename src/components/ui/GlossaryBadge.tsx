'use client';

import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

interface GlossaryItem {
  term: string;
  simpleExplanation: string;
}

interface GlossaryBadgeProps {
  title?: string;
  items: GlossaryItem[];
}

export function GlossaryBadge({
  title = 'Entenda os termos sem complicação',
  items,
}: GlossaryBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-[10px] border border-[#E2D5C7] bg-[#F5ECE0]/80 px-4 py-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left text-[13px] font-medium text-[#4A3E3A] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#710002]" />
          <span>{title}</span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-[#6D5F58]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#6D5F58]" />
        )}
      </button>

      {open && (
        <div className="mt-3 pt-3 border-t border-[#E6DDD4] grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
          {items.map((item) => (
            <div
              key={item.term}
              className="rounded-lg border border-[#E6DDD4] bg-[#FAF5EE] p-3"
            >
              <div className="font-semibold text-[#710002]">{item.term}</div>
              <p className="text-[#5C4E48] leading-relaxed mt-0.5">
                {item.simpleExplanation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
