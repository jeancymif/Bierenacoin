import { alertPreferencesSchema } from '../schemas/spotSchema';
import {
  BarSpot,
  ContributorStats,
  CustomNgandaSpot,
  LocalAlertEvent,
  LocalAlertPreferences,
  SpotCommunityData,
} from '../types/kinbiere';

const COMMUNITY_KEY = 'kinbiere_community_v1';
const CUSTOM_SPOTS_KEY = 'kinbiere_custom_spots_v1';
const FAVORITES_KEY = 'kinbiere_favorites_v1';
const STATS_KEY = 'kinbiere_stats_v1';
const OFFLINE_CACHE_KEY = 'kinbiere_offline_places_v1';
const ALERT_PREFS_KEY = 'kinbiere_alert_prefs_v1';
const ALERT_HISTORY_KEY = 'kinbiere_alert_history_v1';

const DEFAULT_ALERT_PREFS: LocalAlertPreferences = {
  enabled: true,
  watchedCommunes: ['bandalungwa', 'matonge', 'limete'],
  notifyPriceDrops: true,
  notifyHappyHours: true,
};

// Limit cached geospatial coordinates to 7 days (well within 30-day GMP ToS cap)
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota exceeded on localStorage
  }
}

export function loadCommunityMap(): Record<string, SpotCommunityData> {
  return safeReadJson<Record<string, SpotCommunityData>>(COMMUNITY_KEY, {});
}

export function saveCommunityEntry(entry: SpotCommunityData): Record<string, SpotCommunityData> {
  const current = loadCommunityMap();
  const next = { ...current, [entry.placeId]: entry };
  safeWriteJson(COMMUNITY_KEY, next);
  return next;
}

export function loadCustomSpots(): CustomNgandaSpot[] {
  return safeReadJson<CustomNgandaSpot[]>(CUSTOM_SPOTS_KEY, []);
}

export function saveCustomSpot(spot: CustomNgandaSpot): CustomNgandaSpot[] {
  const current = loadCustomSpots();
  const next = [spot, ...current.filter((s) => s.id !== spot.id)].slice(0, 60);
  safeWriteJson(CUSTOM_SPOTS_KEY, next);
  return next;
}

export function deleteCustomSpot(spotId: string): CustomNgandaSpot[] {
  const current = loadCustomSpots();
  const next = current.filter((s) => s.id !== spotId);
  safeWriteJson(CUSTOM_SPOTS_KEY, next);
  return next;
}

export function clearSpotPromo(placeId: string): Record<string, SpotCommunityData> {
  const current = loadCommunityMap();
  const existing = current[placeId];
  if (!existing) return current;
  const next: Record<string, SpotCommunityData> = {
    ...current,
    [placeId]: {
      ...existing,
      happyHourActive: false,
      happyHourPromo: '',
      happyHourUntil: '',
      lastUpdatedAt: new Date().toISOString(),
    },
  };
  safeWriteJson(COMMUNITY_KEY, next);
  return next;
}

export function loadFavoriteIds(): string[] {
  return safeReadJson<string[]>(FAVORITES_KEY, []);
}

export function toggleFavoriteId(spotId: string): string[] {
  const current = loadFavoriteIds();
  const exists = current.includes(spotId);
  const next = exists ? current.filter((id) => id !== spotId) : [...current, spotId];
  safeWriteJson(FAVORITES_KEY, next);
  return next;
}

export function loadContributorStats(): ContributorStats {
  return safeReadJson<ContributorStats>(STATS_KEY, { points: 0, reportsCount: 0 });
}

export function addContributorPoints(deltaPoints: number): ContributorStats {
  const current = loadContributorStats();
  const next: ContributorStats = {
    points: current.points + deltaPoints,
    reportsCount: current.reportsCount + 1,
  };
  safeWriteJson(STATS_KEY, next);
  return next;
}

interface CachedPlacesPayload {
  savedAt: number;
  places: BarSpot[];
}

export function saveOfflinePlacesCache(communeKey: string, places: BarSpot[]): void {
  const all = safeReadJson<Record<string, CachedPlacesPayload>>(OFFLINE_CACHE_KEY, {});
  const stripped = places.slice(0, 25).map((p) => ({
    id: p.id,
    name: p.name,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    commune: p.commune,
    source: p.source,
    rating: p.rating,
    userRatingCount: p.userRatingCount,
    isOpenNow: p.isOpenNow,
    googleMapsURI: p.googleMapsURI,
  }));
  all[communeKey] = { savedAt: Date.now(), places: stripped };
  safeWriteJson(OFFLINE_CACHE_KEY, all);
}

export function loadOfflinePlacesCache(communeKey: string): BarSpot[] {
  const all = safeReadJson<Record<string, CachedPlacesPayload>>(OFFLINE_CACHE_KEY, {});
  const entry = all[communeKey];
  if (!entry) return [];
  if (Date.now() - entry.savedAt > CACHE_TTL_MS) {
    return [];
  }
  return entry.places;
}

export function loadAlertPreferences(): LocalAlertPreferences {
  const raw = safeReadJson<unknown>(ALERT_PREFS_KEY, DEFAULT_ALERT_PREFS);
  const parsed = alertPreferencesSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_ALERT_PREFS;
}

export function saveAlertPreferences(prefs: LocalAlertPreferences): LocalAlertPreferences {
  const parsed = alertPreferencesSchema.safeParse(prefs);
  const safe = parsed.success ? parsed.data : DEFAULT_ALERT_PREFS;
  safeWriteJson(ALERT_PREFS_KEY, safe);
  return safe;
}

export function loadAlertHistory(): LocalAlertEvent[] {
  const raw = safeReadJson<unknown>(ALERT_HISTORY_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 30) as LocalAlertEvent[];
}

export function saveAlertHistory(events: LocalAlertEvent[]): LocalAlertEvent[] {
  const trimmed = events.slice(0, 30);
  safeWriteJson(ALERT_HISTORY_KEY, trimmed);
  return trimmed;
}
