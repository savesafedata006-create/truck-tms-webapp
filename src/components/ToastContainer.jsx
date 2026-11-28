import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none">
      {toasts.map((t) => {
        const isWarn = t.type === 'warn';
        const isInfo = t.type === 'info';
        return (
          <div
            key={t.id}
            className="pointer-events-auto animate-fade-up flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-900/95 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md"
          >
            {isWarn ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            ) : isInfo ? (
              <Info className="h-4 w-4 shrink-0 text-blue-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="ปิดการแจ้งเตือน"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
