import React from 'react';
import { Flame, TrendingDown, X } from 'lucide-react';
import { LocalAlertEvent } from '../types/kinbiere';

interface LocalAlertToastProps {
  alert: LocalAlertEvent | null;
  onViewSpot: (alert: LocalAlertEvent) => void;
  onDismiss: () => void;
}

export const LocalAlertToast: React.FC<LocalAlertToastProps> = ({
  alert,
  onViewSpot,
  onDismiss,
}) => {
  if (!alert) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 right-3 left-3 sm:left-auto sm:right-5 sm:w-96 z-50 rounded-2xl bg-stone-900 text-white border border-stone-700 shadow-2xl p-3.5 flex items-start gap-3"
    >
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
          alert.type === 'happy_hour'
            ? 'bg-amber-500 text-stone-950'
            : 'bg-emerald-500 text-stone-950'
        }`}
      >
        {alert.type === 'happy_hour' ? (
          <Flame className="w-4 h-4" aria-hidden="true" />
        ) : (
          <TrendingDown className="w-4 h-4" aria-hidden="true" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-amber-300 truncate">{alert.title}</div>
        <p className="mt-0.5 text-xs text-stone-100 leading-snug">{alert.body}</p>
        {alert.spotId && (
          <button
            type="button"
            onClick={() => onViewSpot(alert)}
            className="mt-2 inline-flex items-center px-2.5 py-1 rounded-lg bg-white text-stone-900 text-[11px] font-semibold hover:bg-stone-100 cursor-pointer"
          >
            Voir ce spot
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer la notification"
        className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
