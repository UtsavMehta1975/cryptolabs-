import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useStore } from '../store/useStore';

export const ToastContainer: React.FC = () => {
  const toasts = useStore((s) => s.toasts);
  const removeToast = useStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((toast) => {
        const styles =
          toast.type === 'error'
            ? 'border-rose-500/40 bg-rose-50 text-rose-900 dark:bg-rose-950/90 dark:text-rose-100'
            : toast.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-100'
              : 'border-cyan-500/40 bg-cyan-50 text-cyan-900 dark:bg-slate-900/95 dark:text-slate-100';

        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'success'
              ? CheckCircle2
              : Info;

        const iconColor =
          toast.type === 'error'
            ? 'text-rose-500'
            : toast.type === 'success'
              ? 'text-emerald-500'
              : 'text-cyan-500';

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs shadow-lg backdrop-blur ${styles}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
            <span className="flex-1 leading-relaxed font-medium">
              {toast.message}
            </span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-70 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
