'use client';

import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  text: string;
  title?: string;
  align?: 'center' | 'left' | 'right';
}

export function InfoTooltip({ text, title, align = 'center' }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);

  const positionClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={title ?? 'Mais informações'}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-[#8A7B73] hover:text-[#710002] hover:bg-[#EFE4D6] transition cursor-help"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute bottom-full mb-2 ${positionClass} z-50 w-[250px] sm:w-[275px] rounded-lg border border-[#CFB09C] bg-[#261B1A] px-3.5 py-2.5 text-left text-[12px] leading-relaxed font-normal text-[#FAF5EE] shadow-md pointer-events-auto`}
        >
          {title && (
            <span className="block font-semibold text-[#F1E3D2] mb-0.5">
              {title}
            </span>
          )}
          <span className="block text-[#EAE0D5]">{text}</span>
        </span>
      )}
    </span>
  );
}
