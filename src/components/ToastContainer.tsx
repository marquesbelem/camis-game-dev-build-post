'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
}

export function ToastContainer({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="camis-toast-item pointer-events-auto flex items-center gap-2 rounded-full border border-orange-300 bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl dark:border-orange-500/50 dark:bg-orange-600"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>{toast.text}</span>
        </div>
      ))}
    </div>
  );
}
