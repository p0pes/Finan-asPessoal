'use client';

import React from 'react';

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="rounded-[12px] border border-[#D8CECA] bg-[#FAF5EE] px-6 py-10 text-center max-w-xl mx-auto my-4">
      <div className="mx-auto mb-3.5 h-12 w-12 rounded-full border border-[#CFB09C] bg-[#EFE4D6] flex items-center justify-center">
        <Icon className="h-5 w-5 text-[#710002]" />
      </div>
      <h3 className="font-editorial text-[21px] font-medium text-[#261B1A]">
        {title}
      </h3>
      <p className="text-[13.5px] text-[#6D5F58] leading-relaxed mt-1.5 max-w-md mx-auto">
        {description}
      </p>

      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="rounded-md bg-[#710002] hover:bg-[#590002] text-[#FAF5EE] px-4 py-2 text-[13.5px] font-medium transition cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="rounded-md border border-[#D8CECA] bg-[#FDF9F3] hover:bg-[#EFE4D6] text-[#4A3E3A] px-4 py-2 text-[13.5px] font-medium transition cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
