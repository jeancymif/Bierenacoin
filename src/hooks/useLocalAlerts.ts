import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BEER_CATALOG,
  formatCdf,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import {
  BarSpot,
  CommuneId,
  LocalAlertEvent,
  LocalAlertPreferences,
  SpotCommunityData,
} from '../types/kinbiere';
import {
  loadAlertHistory,
  loadAlertPreferences,
  saveAlertHistory,
  saveAlertPreferences,
} from '../utils/storage';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

function getInitialPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

async function sendSystemLocalPush(title: string, body: string, tag: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 800)),
      ]);
      if (registration && 'showNotification' in registration) {
        const iconUrl = `${import.meta.env.BASE_URL}pwa-192x192.png`;
        await registration.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
      tag,
    });
  } catch {
    // Silent fallback: in-app toast + history remain available
  }
}

export function useLocalAlerts() {
  const [preferences, setPreferences] = useState<LocalAlertPreferences>(() =>
    loadAlertPreferences()
  );
  const [alerts, setAlerts] = useState<LocalAlertEvent[]>(() => loadAlertHistory());
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getInitialPermission()
  );
  const [activeToast, setActiveToast] = useState<LocalAlertEvent | null>(null);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => setActiveToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  const unreadCount = useMemo(
    () => alerts.filter((a) => !a.read).length,
    [alerts]
  );

  const updatePreferences = useCallback(
    (updater: (prev: LocalAlertPreferences) => LocalAlertPreferences) => {
      setPreferences((prev) => saveAlertPreferences(updater(prev)));
    },
    []
  );

  const requestPushPermission = useCallback(async (): Promise<BrowserNotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        updatePreferences((prev) => ({ ...prev, enabled: true }));
      }
      return result;
    } catch {
      return permission;
    }
  }, [permission, updatePreferences]);

  const dispatchAlert = useCallback((event: Omit<LocalAlertEvent, 'id' | 'createdAt' | 'read'>) => {
    const fullEvent: LocalAlertEvent = {
      ...event,
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      read: false,
    };

    setAlerts((prev) => saveAlertHistory([fullEvent, ...prev]));
    setActiveToast(fullEvent);
    void sendSystemLocalPush(fullEvent.title, fullEvent.body, fullEvent.id);
  }, []);

  /**
   * Détecte automatiquement les baisses de prix et lancements de Happy Hour
   * dans les communes surveillées lorsqu'un bar ou dépôt est mis à jour.
   */
  const evaluateSpotUpdate = useCallback(
    (params: {
      spotName: string;
      previous?: SpotCommunityData;
      next: SpotCommunityData;
      communityMap: Record<string, SpotCommunityData>;
    }) => {
      const { spotName, previous, next, communityMap } = params;
      if (!preferences.enabled) return;

      const isWatchedCommune =
        preferences.watchedCommunes.length === 0 ||
        preferences.watchedCommunes.includes(next.commune);
      if (!isWatchedCommune) return;

      const communeName =
        KINSHASA_COMMUNES.find((c) => c.id === next.commune)?.name ?? 'Kinshasa';

      // 1. Détection lancement de Happy Hour
      if (preferences.notifyHappyHours && !previous?.happyHourActive && next.happyHourActive) {
        const promoDetail = next.happyHourPromo
          ? next.happyHourPromo
          : 'Promo Happy Hour en cours';
        const untilSuffix = next.happyHourUntil ? ` jusqu’à ${next.happyHourUntil}` : '';
        dispatchAlert({
          type: 'happy_hour',
          spotId: next.placeId,
          spotName,
          commune: next.commune,
          title: `Happy Hour à ${communeName} — ${spotName}`,
          body: `${promoDetail}${untilSuffix}`,
        });
      }

      // 2. Détection baisse de prix sur place ou nouveau meilleur prix de la commune
      if (preferences.notifyPriceDrops) {
        for (const beer of BEER_CATALOG) {
          const newPrice = next.prices[beer.id];
          if (typeof newPrice !== 'number') continue;

          const oldSpotPrice = previous?.prices?.[beer.id];
          if (typeof oldSpotPrice === 'number' && newPrice < oldSpotPrice) {
            const diff = oldSpotPrice - newPrice;
            dispatchAlert({
              type: 'price_drop',
              spotId: next.placeId,
              spotName,
              commune: next.commune,
              title: `Baisse de prix à ${communeName} — ${spotName}`,
              body: `${beer.name} (${beer.format}) passe à ${formatCdf(newPrice)} (-${formatCdf(diff)})`,
            });
            break;
          }

          // Compare with other known spots in the same commune
          const otherPricesInCommune = Object.values(communityMap)
            .filter((entry) => entry.placeId !== next.placeId && entry.commune === next.commune)
            .map((entry) => entry.prices?.[beer.id])
            .filter((v): v is number => typeof v === 'number');

          if (otherPricesInCommune.length > 0) {
            const communeMin = Math.min(...otherPricesInCommune);
            if (newPrice < communeMin) {
              dispatchAlert({
                type: 'price_drop',
                spotId: next.placeId,
                spotName,
                commune: next.commune,
                title: `Meilleur prix à ${communeName} — ${spotName}`,
                body: `${beer.name} (${beer.format}) à ${formatCdf(newPrice)} (moins cher que ${formatCdf(communeMin)})`,
              });
              break;
            }
          }
        }
      }
    },
    [dispatchAlert, preferences]
  );

  const sendTestAlert = useCallback(
    (fallbackCommune: CommuneId, referenceSpot?: BarSpot) => {
      const targetCommune: Exclude<CommuneId, 'all'> =
        preferences.watchedCommunes[0] ??
        (fallbackCommune !== 'all' ? fallbackCommune : 'bandalungwa');
      const communeName =
        KINSHASA_COMMUNES.find((c) => c.id === targetCommune)?.name ?? 'Bandalungwa';

      const spotName = referenceSpot?.name ?? `Terrasse Test ${communeName}`;
      const spotId = referenceSpot?.id ?? '';

      dispatchAlert({
        type: 'price_drop',
        spotId,
        spotName,
        commune: targetCommune,
        title: `Alerte BièreNaCoin (${communeName})`,
        body: `${spotName} : Primus 72 cl baissée à 3 000 CDF & Happy Hour actif !`,
      });
    },
    [dispatchAlert, preferences.watchedCommunes]
  );

  const toggleWatchedCommune = useCallback(
    (commune: Exclude<CommuneId, 'all'>) => {
      updatePreferences((prev) => {
        const exists = prev.watchedCommunes.includes(commune);
        const nextList = exists
          ? prev.watchedCommunes.filter((c) => c !== commune)
          : [...prev.watchedCommunes, commune];
        return { ...prev, watchedCommunes: nextList };
      });
    },
    [updatePreferences]
  );

  const markAllRead = useCallback(() => {
    setAlerts((prev) => saveAlertHistory(prev.map((item) => ({ ...item, read: true }))));
  }, []);

  const clearAlerts = useCallback(() => {
    setAlerts(saveAlertHistory([]));
  }, []);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  return {
    preferences,
    alerts,
    unreadCount,
    permission,
    activeToast,
    updatePreferences,
    toggleWatchedCommune,
    requestPushPermission,
    evaluateSpotUpdate,
    sendTestAlert,
    markAllRead,
    clearAlerts,
    dismissToast,
  };
}
