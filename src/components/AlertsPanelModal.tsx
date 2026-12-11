import React from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Flame,
  MapPin,
  Sparkles,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import { KINSHASA_COMMUNES } from '../data/kinshasaCatalog';
import { BrowserNotificationPermission } from '../hooks/useLocalAlerts';
import {
  CommuneId,
  LocalAlertEvent,
  LocalAlertPreferences,
} from '../types/kinbiere';

interface AlertsPanelModalProps {
  isOpen: boolean;
  preferences: LocalAlertPreferences;
  alerts: LocalAlertEvent[];
  permission: BrowserNotificationPermission;
  onClose: () => void;
  onToggleEnabled: () => void;
  onTogglePriceDrops: () => void;
  onToggleHappyHours: () => void;
  onToggleCommune: (commune: Exclude<CommuneId, 'all'>) => void;
  onRequestPermission: () => void;
  onSendTestAlert: () => void;
  onMarkAllRead: () => void;
  onClearAlerts: () => void;
  onSelectAlertSpot: (alert: LocalAlertEvent) => void;
}

function formatAlertTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('fr-CD', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AlertsPanelModal: React.FC<AlertsPanelModalProps> = ({
  isOpen,
  preferences,
  alerts,
  permission,
  onClose,
  onToggleEnabled,
  onTogglePriceDrops,
  onToggleHappyHours,
  onToggleCommune,
  onRequestPermission,
  onSendTestAlert,
  onMarkAllRead,
  onClearAlerts,
  onSelectAlertSpot,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alerts-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="alerts-modal-title"
                className="font-display text-base font-bold text-stone-900 truncate"
              >
                Alertes Bons Plans &amp; Happy Hours
              </h2>
              <p className="text-xs text-stone-500 truncate">
                Notifications push locales dans vos communes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau d’alertes"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Master switch & browser push permission */}
          <section className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-stone-900">
                  Alertes locales actives
                </div>
                <div className="text-xs text-stone-500">
                  Surveille les baisses de prix et Happy Hours
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleEnabled}
                aria-pressed={preferences.enabled}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  preferences.enabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-white border border-stone-300 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {preferences.enabled ? 'Activées' : 'En pause'}
              </button>
            </div>

            {/* Browser Notification API status */}
            <div className="pt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
              {permission === 'granted' ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Notifications push navigateur autorisées</span>
                </div>
              ) : permission === 'default' ? (
                <button
                  type="button"
                  onClick={onRequestPermission}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span>Autoriser les notifications push sur cet appareil</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-xs text-stone-600">
                  <BellOff className="w-3.5 h-3.5 text-stone-400 shrink-0" aria-hidden="true" />
                  <span>
                    {permission === 'denied'
                      ? 'Notifications système bloquées : les alertes restent visibles dans l’app.'
                      : 'Alertes affichées directement dans l’application.'}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Watched communes */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-stone-900">
                Communes surveillées
              </h3>
              <span className="text-[11px] text-stone-500">
                {preferences.watchedCommunes.length === 0
                  ? 'Toutes les communes'
                  : `${preferences.watchedCommunes.length} sélectionnée(s)`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {KINSHASA_COMMUNES.map((c) => {
                const active = preferences.watchedCommunes.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onToggleCommune(c.id)}
                    aria-pressed={active}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-50 border-amber-300 text-amber-950 font-semibold'
                        : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <MapPin
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-amber-600' : 'text-stone-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Alert triggers */}
          <section className="space-y-2">
            <h3 className="font-display text-sm font-bold text-stone-900">
              Types d’alertes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onTogglePriceDrops}
                aria-pressed={preferences.notifyPriceDrops}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  preferences.notifyPriceDrops
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-stone-200 text-stone-600'
                }`}
              >
                <TrendingDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Baisse de prix d’une bière</span>
              </button>

              <button
                type="button"
                onClick={onToggleHappyHours}
                aria-pressed={preferences.notifyHappyHours}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  preferences.notifyHappyHours
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-stone-200 text-stone-600'
                }`}
              >
                <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Lancement d’un Happy Hour</span>
              </button>
            </div>
          </section>

          {/* Quick test button */}
          <button
            type="button"
            onClick={onSendTestAlert}
            className="w-full min-h-[44px] px-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>Tester une alerte push locale maintenant</span>
          </button>

          {/* Recent alerts feed */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-stone-900">
                Alertes récentes ({alerts.length})
              </h3>
              {alerts.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tout lire</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearAlerts}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Vider</span>
                  </button>
                </div>
              )}
            </div>

            {alerts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 p-5 text-center text-xs text-stone-500">
                Aucune alerte reçue pour le moment. Dès qu’un dépôt ou une terrasse baisse ses prix ou lance un Happy Hour dans vos communes, vous serez prévenu ici et par notification push.
              </div>
            ) : (
              <div className="space-y-2">
                {alerts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectAlertSpot(item)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      item.read
                        ? 'bg-white border-stone-200 hover:bg-stone-50'
                        : 'bg-amber-50/70 border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
                        {item.type === 'happy_hour' ? (
                          <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                        ) : (
                          <TrendingDown
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{item.title}</span>
                      </div>
                      <span className="font-mono text-[11px] text-stone-400 shrink-0 tabular-nums">
                        {formatAlertTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-700">{item.body}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
