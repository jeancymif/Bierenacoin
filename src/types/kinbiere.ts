export type BeerBrandId =
  | 'primus72'
  | 'turboking'
  | 'mutzig'
  | 'heineken'
  | 'skol'
  | 'nkoyi'
  | 'nkoyi_rousse'
  | 'castel'
  | 'beaufort'
  | 'doppel'
  | 'export33'
  | 'guinness'
  | 'simba'
  | 'tembo';

export type CommuneId =
  | 'all'
  | 'bandalungwa'
  | 'matonge'
  | 'limete'
  | 'gombe'
  | 'ngaliema'
  | 'kintambo';

export type PaymentMethod = 'cash' | 'mpesa' | 'airtel' | 'orange';

export type AmbianceType = 'calme' | 'animee' | 'live_dj';

export type SortMode = 'price_asc' | 'distance_asc' | 'popular';

export type AppTab =
  | 'map'
  | 'prices'
  | 'happy_hours'
  | 'favorites'
  | 'stats'
  | 'download'
  | 'about'
  | 'best_spot'
  | 'partners'
  | 'admin';

export type ManagedPageId =
  | 'map'
  | 'prices'
  | 'happy_hours'
  | 'favorites'
  | 'stats'
  | 'download'
  | 'about'
  | 'best_spot'
  | 'partners';

export interface PublicPagesConfig {
  enabledPages: Record<ManagedPageId, boolean>;
  chatbotEnabled: boolean;
  maintenanceMode: boolean;
  announcementBanner: string;
  updatedAt: string;
}

export interface SecurityPolicyConfig {
  wafEnabled: boolean;
  autoBanEnabled: boolean;
  strictValidation: boolean;
  maxRequestsPerMinute: number;
  banDurationMinutes: number;
  maxFailedLoginsBeforeBan: number;
}

export type AttackCategory =
  | 'SQL_INJECTION'
  | 'XSS_INJECTION'
  | 'PATH_TRAVERSAL'
  | 'COMMAND_INJECTION'
  | 'PROTOTYPE_POLLUTION'
  | 'BRUTE_FORCE'
  | 'RATE_LIMIT_FLOOD';

export interface SecurityIncident {
  id: string;
  timestamp: string;
  ipMasked: string;
  method: string;
  path: string;
  category: AttackCategory;
  severity: 'high' | 'critical' | 'medium';
  action: 'BLOCKED_403' | 'AUTO_BANNED' | 'RATE_LIMITED_429';
  detail: string;
}

export interface BlockedIpEntry {
  ipMasked: string;
  ipHash: string;
  reason: string;
  blockedAt: string;
  expiresAt: string;
  hits: number;
}

export interface AuditCheckItem {
  id: string;
  label: string;
  category: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface SecurityAuditReport {
  generatedAt: string;
  score: number;
  totalInspectedRequests: number;
  totalBlockedAttacks: number;
  activeBannedIpsCount: number;
  policy: SecurityPolicyConfig;
  checks: AuditCheckItem[];
  incidents: SecurityIncident[];
  blockedIps: BlockedIpEntry[];
}

export interface BeerCatalogItem {
  id: BeerBrandId;
  name: string;
  format: string;
  brewery: 'Bralima' | 'Bracongo' | 'Brasimba';
}

export interface CommuneInfo {
  id: Exclude<CommuneId, 'all'>;
  name: string;
  subtitle: string;
  center: { lat: number; lng: number };
  radiusMeters: number;
}

export interface SpotCommunityData {
  placeId: string;
  commune: Exclude<CommuneId, 'all'>;
  prices: Partial<Record<BeerBrandId, number>>;
  isIceCold: boolean;
  hasGenerator: boolean;
  ambiance: AmbianceType;
  paymentMethods: PaymentMethod[];
  landmark: string;
  happyHourActive: boolean;
  happyHourPromo: string;
  happyHourUntil: string;
  confirmations: number;
  lastUpdatedAt: string;
}

export interface CustomNgandaSpot {
  id: string;
  name: string;
  address: string;
  commune: Exclude<CommuneId, 'all'>;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface BarSpot {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  commune: Exclude<CommuneId, 'all'>;
  source: 'google_places' | 'community';
  rating?: number;
  userRatingCount?: number;
  isOpenNow?: boolean;
  googleMapsURI?: string;
  photoUri?: string;
  photoAttribution?: string;
  community?: SpotCommunityData;
  distanceMeters?: number;
}

export interface ContributorStats {
  points: number;
  reportsCount: number;
}

export interface FilterState {
  commune: CommuneId;
  brand: BeerBrandId | 'all';
  breweryFilter?: 'all' | 'Bracongo' | 'Bralima' | 'Brasimba';
  iceColdOnly: boolean;
  happyHourOnly: boolean;
  generatorOnly: boolean;
  mobileMoneyOnly: boolean;
  bralimaFlagshipOnly: boolean;
  bracongoFlagshipOnly?: boolean;
  sortBy: SortMode;
  searchQuery: string;
}

export type LocalAlertType = 'price_drop' | 'happy_hour';

export interface LocalAlertPreferences {
  enabled: boolean;
  watchedCommunes: Exclude<CommuneId, 'all'>[];
  notifyPriceDrops: boolean;
  notifyHappyHours: boolean;
}

export interface LocalAlertEvent {
  id: string;
  type: LocalAlertType;
  spotId: string;
  spotName: string;
  commune: Exclude<CommuneId, 'all'>;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}
