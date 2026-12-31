'use client';

import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastData {
  id: number;
  kind: 'success' | 'info' | 'error';
  message: string;
}

interface ToastNoticeProps {
  toast: ToastData | null;
  onDismiss: () => void;
}

export function ToastNotice({ toast, onDismiss }: ToastNoticeProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const styles =
    toast.kind === 'error'
      ? 'border-[#710002]/40 bg-[#261B1A] text-[#FAF5EE]'
      : toast.kind === 'success'
        ? 'border-[#CFB09C] bg-[#261B1A] text-[#FAF5EE]'
        : 'border-[#D8CECA] bg-[#FAF5EE] text-[#261B1A]';

  const Icon =
    toast.kind === 'error'
      ? AlertCircle
      : toast.kind === 'success'
        ? CheckCircle2
        : Info;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-[380px] z-50 pointer-events-none flex justify-end">
      <div
        role="status"
        className={`pointer-events-auto w-full rounded-[10px] border px-4 py-3 shadow-lg flex items-start justify-between gap-3 text-[13px] ${styles}`}
      >
        <div className="flex items-start gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 mt-0.5 ${
              toast.kind === 'info' ? 'text-[#710002]' : 'text-[#CFB09C]'
            }`}
          />
          <span className="leading-snug">{toast.message}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          aria-label="Fechar notificação"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
