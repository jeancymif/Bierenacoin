import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Award, Beer, MapPin, RefreshCw, ShieldCheck, Wrench } from 'lucide-react';
import { ActionBiereView } from './components/ActionBiereView';
import { ActionTickerBanner } from './components/ActionTickerBanner';
import { AddSpotModal } from './components/AddSpotModal';
import { AdminSecurityPage } from './components/AdminSecurityPage';
import { AlertsPanelModal } from './components/AlertsPanelModal';
import { CommunePriceChart } from './components/CommunePriceChart';
import { FilterStrip } from './components/FilterStrip';
import { HeaderBar } from './components/HeaderBar';
import { HelpChatbotWidget } from './components/HelpChatbotWidget';
import { InfoPages } from './components/InfoPages';
import { KinshasaMapView } from './components/KinshasaMapView';
import { LocalAlertToast } from './components/LocalAlertToast';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SpotCard } from './components/SpotCard';
import { SpotDetailSheet } from './components/SpotDetailSheet';
import {
  BEER_CATALOG,
  BRACONGO_FLAGSHIP_IDS,
  BRALIMA_FLAGSHIP_IDS,
  formatCdf,
  getContributorBadge,
  haversineDistanceMeters,
  KINSHASA_COMMUNES,
  KINSHASA_DEFAULT_CENTER,
} from './data/kinshasaCatalog';
import { useGeolocation } from './hooks/useGeolocation';
import { useKinshasaPlaces } from './hooks/useKinshasaPlaces';
import { useLocalAlerts } from './hooks/useLocalAlerts';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useRouteCalculator } from './hooks/useRouteCalculator';
import {
  AppTab,
  BarSpot,
  BeerBrandId,
  ContributorStats,
  CustomNgandaSpot,
  FilterState,
  LocalAlertEvent,
  ManagedPageId,
  PublicPagesConfig,
  SpotCommunityData,
} from './types/kinbiere';
import {
  addContributorPoints,
  clearSpotPromo,
  deleteCustomSpot,
  loadCommunityMap,
  loadContributorStats,
  loadCustomSpots,
  loadFavoriteIds,
  saveCommunityEntry,
  saveCustomSpot,
  toggleFavoriteId,
} from './utils/storage';
import { buildApiUrl, hasBackendApi } from './utils/apiConfig';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const DEFAULT_PAGES_CONFIG: PublicPagesConfig = {
  enabledPages: {
    map: true,
    prices: true,
    happy_hours: true,
    favorites: true,
    stats: true,
    download: true,
    about: true,
    best_spot: true,
    partners: true,
  },
  chatbotEnabled: true,
  maintenanceMode: false,
  announcementBanner: '',
  updatedAt: '',
};

function getLowestPrice(
  spot: BarSpot,
  brand: BeerBrandId | 'all'
): number | undefined {
  const prices = spot.community?.prices;
  if (!prices) return undefined;
  if (brand !== 'all') return prices[brand];

  let min = Infinity;
  for (const item of BEER_CATALOG) {
    const val = prices[item.id];
    if (typeof val === 'number' && val < min) min = val;
  }
  return Number.isFinite(min) ? min : undefined;
}

const KinshasaAppShell: React.FC<{ quotaExceeded: boolean }> = ({ quotaExceeded }) => {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('map');
  const [filters, setFilters] = useState<FilterState>({
    commune: 'bandalungwa',
    brand: 'all',
    iceColdOnly: false,
    happyHourOnly: false,
    generatorOnly: false,
    mobileMoneyOnly: false,
    bralimaFlagshipOnly: false,
    bracongoFlagshipOnly: false,
    sortBy: 'price_asc',
    searchQuery: '',
  });

  const [communityMap, setCommunityMap] = useState<Record<string, SpotCommunityData>>(() =>
    loadCommunityMap()
  );
  const [customSpots, setCustomSpots] = useState<CustomNgandaSpot[]>(() =>
    loadCustomSpots()
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteIds());
  const [stats, setStats] = useState<ContributorStats>(() => loadContributorStats());

  const [selectedMapSpot, setSelectedMapSpot] = useState<BarSpot | null>(null);
  const [detailSpot, setDetailSpot] = useState<BarSpot | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState(false);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [pagesConfig, setPagesConfig] = useState<PublicPagesConfig>(DEFAULT_PAGES_CONFIG);
  const [isAdminVisible, setIsAdminVisible] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('kinbiere_admin_unlocked') === '1';
    } catch {
      return false;
    }
  });

  const handleAdminVisibilityChange = useCallback(
    (visible: boolean) => {
      setIsAdminVisible(visible);
      try {
        if (visible) {
          window.sessionStorage.setItem('kinbiere_admin_unlocked', '1');
        } else {
          window.sessionStorage.removeItem('kinbiere_admin_unlocked');
        }
      } catch {
        // Storage unavailable
      }
      if (!visible && activeTab === 'admin') {
        setActiveTab(pagesConfig.enabledPages.map ? 'map' : 'prices');
      }
    },
    [activeTab, pagesConfig.enabledPages.map]
  );

  useEffect(() => {
    if (!hasBackendApi()) return;
    let active = true;
    const loadPagesConfig = async () => {
      try {
        const res = await fetch(buildApiUrl('/api/public/pages-config'));
        if (!res.ok) return;
        const data = (await res.json()) as PublicPagesConfig;
        if (active && data?.enabledPages) {
          setPagesConfig({
            ...DEFAULT_PAGES_CONFIG,
            ...data,
            enabledPages: {
              ...DEFAULT_PAGES_CONFIG.enabledPages,
              ...data.enabledPages,
            },
          });
        }
      } catch {
        // Keep safe defaults when offline
      }
    };
    void loadPagesConfig();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const order: ManagedPageId[] = [
      'map',
      'prices',
      'happy_hours',
      'favorites',
      'stats',
      'best_spot',
      'partners',
      'download',
      'about',
    ];
    if (activeTab === 'admin') {
      if (!isAdminVisible) {
        const fallback = order.find((id) => pagesConfig.enabledPages[id]);
        setActiveTab(fallback ?? 'map');
      }
      return;
    }
    if (pagesConfig.enabledPages[activeTab] === false) {
      const fallback = order.find((id) => pagesConfig.enabledPages[id]);
      setActiveTab(fallback ?? (isAdminVisible ? 'admin' : 'map'));
    }
  }, [activeTab, pagesConfig, isAdminVisible]);

  const {
    preferences: alertPreferences,
    alerts: localAlerts,
    unreadCount: alertsUnreadCount,
    permission: pushPermission,
    activeToast,
    updatePreferences: updateAlertPreferences,
    toggleWatchedCommune,
    requestPushPermission,
    evaluateSpotUpdate,
    sendTestAlert,
    markAllRead,
    clearAlerts,
    dismissToast,
  } = useLocalAlerts();

  const {
    status: geoStatus,
    userLocation,
    errorMessage: geoError,
    startTracking,
  } = useGeolocation();

  const {
    places: googlePlaces,
    promoPlaces,
    isLoading: placesLoading,
    promoLoading,
    error: placesError,
    isUsingOfflineCache,
    searchArea,
    searchByText,
    searchPromoBars,
    fetchPlacePhoto,
    retry: retryPlaces,
  } = useKinshasaPlaces(filters.commune, isOnline);

  useEffect(() => {
    if (activeTab === 'happy_hours') {
      void searchPromoBars(filters.commune);
    }
  }, [activeTab, filters.commune, searchPromoBars]);

  const {
    computeRoute,
    clearRoute,
    summary: routeSummary,
    isLoading: routeLoading,
    error: routeError,
  } = useRouteCalculator();

  // Reference point for distance calculations (live Kinshasa GPS or active commune center)
  const referencePoint = useMemo(() => {
    if (userLocation && !userLocation.isOutsideKinshasa) {
      return { lat: userLocation.lat, lng: userLocation.lng };
    }
    if (filters.commune !== 'all') {
      const found = KINSHASA_COMMUNES.find((c) => c.id === filters.commune);
      if (found) return found.center;
    }
    return KINSHASA_DEFAULT_CENTER;
  }, [userLocation, filters.commune]);

  // Merge Google Places + user-submitted custom ngandas + crowdsourced price layers
  const allSpots = useMemo<BarSpot[]>(() => {
    const customAsBars: BarSpot[] = customSpots.map((s) => ({
      id: s.id,
      name: s.name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      commune: s.commune,
      source: 'community',
    }));

    const seenIds = new Set<string>();
    const combined: BarSpot[] = [];
    for (const s of [...customAsBars, ...googlePlaces, ...promoPlaces]) {
      if (!seenIds.has(s.id)) {
        seenIds.add(s.id);
        combined.push(s);
      }
    }

    return combined.map((spot) => ({
      ...spot,
      community: communityMap[spot.id],
      distanceMeters: haversineDistanceMeters(referencePoint, {
        lat: spot.lat,
        lng: spot.lng,
      }),
    }));
  }, [customSpots, googlePlaces, promoPlaces, communityMap, referencePoint]);

  const discoveredPromoSpots = useMemo<BarSpot[]>(() => {
    const confirmedIds = new Set(
      allSpots.filter((s) => s.community?.happyHourActive).map((s) => s.id)
    );
    const queryLower = filters.searchQuery.trim().toLowerCase();
    const candidateSource = promoPlaces.length > 0 ? promoPlaces : googlePlaces;

    return candidateSource
      .map((spot) => ({
        ...spot,
        community: communityMap[spot.id],
        distanceMeters: haversineDistanceMeters(referencePoint, {
          lat: spot.lat,
          lng: spot.lng,
        }),
      }))
      .filter((spot) => {
        if (confirmedIds.has(spot.id)) return false;
        if (filters.commune !== 'all' && spot.commune !== filters.commune) return false;
        if (queryLower) {
          const hay = `${spot.name} ${spot.address}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
  }, [allSpots, promoPlaces, googlePlaces, communityMap, referencePoint, filters.commune, filters.searchQuery]);

  const happyHourSpotsCount = useMemo(
    () => allSpots.filter((s) => s.community?.happyHourActive).length,
    [allSpots]
  );

  const filteredSpots = useMemo<BarSpot[]>(() => {
    const queryLower = filters.searchQuery.trim().toLowerCase();

    const list = allSpots.filter((spot) => {
      if (activeTab === 'happy_hours' && !spot.community?.happyHourActive) {
        return false;
      }
      if (activeTab === 'favorites' && !favoriteIds.includes(spot.id)) {
        return false;
      }
      if (filters.commune !== 'all' && spot.commune !== filters.commune) {
        return false;
      }
      if (filters.brand !== 'all') {
        const hasBrandPrice = typeof spot.community?.prices?.[filters.brand] === 'number';
        // Keep unpriced bars visible unless user specifically sorts by price or filters strictly
        if (
          Object.keys(spot.community?.prices ?? {}).length > 0 &&
          !hasBrandPrice
        ) {
          return false;
        }
      }
      if (filters.bralimaFlagshipOnly) {
        const spotPrices = spot.community?.prices;
        const offersBralimaFlagship =
          spotPrices &&
          BRALIMA_FLAGSHIP_IDS.some((id) => typeof spotPrices[id] === 'number');
        if (!offersBralimaFlagship) return false;
      }
      if (filters.bracongoFlagshipOnly) {
        const spotPrices = spot.community?.prices;
        const offersBracongoFlagship =
          spotPrices &&
          BRACONGO_FLAGSHIP_IDS.some((id) => typeof spotPrices[id] === 'number');
        if (!offersBracongoFlagship) return false;
      }
      if (filters.iceColdOnly && !spot.community?.isIceCold) return false;
      if (filters.happyHourOnly && !spot.community?.happyHourActive) return false;
      if (filters.generatorOnly && !spot.community?.hasGenerator) return false;
      if (filters.mobileMoneyOnly) {
        const pm = spot.community?.paymentMethods ?? [];
        if (!pm.some((m) => m !== 'cash')) return false;
      }
      if (queryLower) {
        const hay = `${spot.name} ${spot.address} ${spot.community?.landmark ?? ''}`.toLowerCase();
        if (!hay.includes(queryLower)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sortBy === 'price_asc') {
        const pa = getLowestPrice(a, filters.brand) ?? Number.MAX_SAFE_INTEGER;
        const pb = getLowestPrice(b, filters.brand) ?? Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
      }
      if (filters.sortBy === 'popular') {
        const ca = a.community?.confirmations ?? 0;
        const cb = b.community?.confirmations ?? 0;
        if (ca !== cb) return cb - ca;
      }
      return (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0);
    });
  }, [allSpots, activeTab, favoriteIds, filters]);

  const chatbotContext = useMemo(() => {
    const communeLabel =
      filters.commune === 'all'
        ? 'Tout Kinshasa'
        : (KINSHASA_COMMUNES.find((c) => c.id === filters.commune)?.name ?? 'Kinshasa');

    let bestSpot: { name: string; price: number } | null = null;
    for (const s of filteredSpots) {
      const p = getLowestPrice(s, filters.brand);
      if (typeof p === 'number' && (!bestSpot || p < bestSpot.price)) {
        bestSpot = { name: s.name, price: p };
      }
    }

    return {
      activeCommune: communeLabel,
      visibleSpotsCount: filteredSpots.length,
      activeActionsCount: happyHourSpotsCount,
      cheapestSpotSummary: bestSpot
        ? `${bestSpot.name} (${formatCdf(bestSpot.price)})`
        : undefined,
    };
  }, [filters.commune, filters.brand, filteredSpots, happyHourSpotsCount]);

  const handleSaveCommunityReport = useCallback(
    (entry: SpotCommunityData) => {
      const previous = communityMap[entry.placeId];
      const targetSpot = allSpots.find((s) => s.id === entry.placeId);
      const nextMap = saveCommunityEntry(entry);
      setCommunityMap(nextMap);
      setStats(addContributorPoints(15));
      setDetailSpot((prev) =>
        prev && prev.id === entry.placeId ? { ...prev, community: entry } : prev
      );
      evaluateSpotUpdate({
        spotName: targetSpot?.name ?? 'Bar de quartier',
        previous,
        next: entry,
        communityMap: nextMap,
      });
    },
    [allSpots, communityMap, evaluateSpotUpdate]
  );

  const handleCreateCustomSpot = useCallback(
    (spot: CustomNgandaSpot, community: SpotCommunityData) => {
      setCustomSpots(saveCustomSpot(spot));
      const nextMap = saveCommunityEntry(community);
      setCommunityMap(nextMap);
      setStats(addContributorPoints(50));
      setPickedCoords(null);
      setIsAddModalOpen(false);
      setActiveTab('map');
      setSelectedMapSpot({
        id: spot.id,
        name: spot.name,
        address: spot.address,
        lat: spot.lat,
        lng: spot.lng,
        commune: spot.commune,
        source: 'community',
        community,
      });
      evaluateSpotUpdate({
        spotName: spot.name,
        next: community,
        communityMap: nextMap,
      });
    },
    [evaluateSpotUpdate]
  );

  const handleSelectAlertSpot = useCallback(
    (alert: LocalAlertEvent) => {
      setIsAlertsModalOpen(false);
      dismissToast();
      setFilters((prev) => ({ ...prev, commune: alert.commune }));
      const matched = allSpots.find((s) => s.id === alert.spotId);
      if (matched) {
        setSelectedMapSpot(matched);
        setDetailSpot(matched);
        setActiveTab('map');
      }
    },
    [allSpots, dismissToast]
  );

  const handleToggleFavorite = useCallback((spotId: string) => {
    setFavoriteIds(toggleFavoriteId(spotId));
  }, []);

  const handleRouteTo = useCallback(
    (spot: BarSpot, mode: 'WALKING' | 'DRIVING' = 'WALKING') => {
      setSelectedMapSpot(spot);
      setDetailSpot(null);
      setActiveTab('map');
      void computeRoute(referencePoint, spot, mode);
    },
    [computeRoute, referencePoint]
  );

  const handleStartMapPick = useCallback(() => {
    setIsAddModalOpen(false);
    setActiveTab('map');
    setIsPickingLocation(true);
  }, []);

  const handleMapPickLocation = useCallback((coords: { lat: number; lng: number }) => {
    setPickedCoords(coords);
    setIsPickingLocation(false);
    setIsAddModalOpen(true);
  }, []);

  const handleClearPromo = useCallback((placeId: string) => {
    const nextMap = clearSpotPromo(placeId);
    setCommunityMap(nextMap);
    setDetailSpot((prev) =>
      prev && prev.id === placeId ? { ...prev, community: nextMap[placeId] } : prev
    );
  }, []);

  const handleDeleteCustomSpot = useCallback((spotId: string) => {
    setCustomSpots(deleteCustomSpot(spotId));
    setSelectedMapSpot((prev) => (prev?.id === spotId ? null : prev));
    setDetailSpot((prev) => (prev?.id === spotId ? null : prev));
  }, []);

  const badge = getContributorBadge(stats.points);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-stone-900">
      {/* Required Google Maps Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <HeaderBar
        activeTab={activeTab}
        enabledPages={pagesConfig.enabledPages}
        alertsUnreadCount={alertsUnreadCount}
        alertsEnabled={alertPreferences.enabled}
        isAdminVisible={isAdminVisible}
        onSelectTab={(tab) => {
          setDetailSpot(null);
          setActiveTab(tab);
        }}
        onOpenAddSpot={() => setIsAddModalOpen(true)}
        onOpenAlerts={() => setIsAlertsModalOpen(true)}
      />

      {pagesConfig.announcementBanner.trim() && (
        <div className="bg-amber-600 text-white px-4 py-2 text-xs font-medium text-center">
          {pagesConfig.announcementBanner}
        </div>
      )}

      {pagesConfig.maintenanceMode && activeTab !== 'admin' ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 shadow-xs p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <Wrench className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-lg font-bold text-stone-900">
                Maintenance en cours sur BièreNaCoin
              </h1>
              <p className="text-xs text-stone-600 leading-relaxed">
                L’équipe met à jour la plateforme et les contrôles de sécurité. Revenez dans quelques instants.
              </p>
            </div>
            {isAdminVisible && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>Accès Administrateur</span>
              </button>
            )}
          </div>
        </main>
      ) : (
        <>
          {detailSpot && (
            <SpotDetailSheet
              spot={detailSpot}
              isFavorite={favoriteIds.includes(detailSpot.id)}
              fetchPlacePhoto={fetchPlacePhoto}
              onClose={() => setDetailSpot(null)}
              onSaveCommunityReport={handleSaveCommunityReport}
              onToggleFavorite={handleToggleFavorite}
              onRouteTo={(s) => handleRouteTo(s, 'WALKING')}
            />
          )}

          {/* Main Responsive Workspace: Desktop 2-Column Split / Mobile Tabbed View */}
          <main
            className={
              detailSpot
                ? 'hidden'
                : 'flex-1 lg:grid lg:grid-cols-[440px_1fr] xl:grid-cols-[470px_1fr] lg:h-[calc(100vh-52px)] lg:overflow-hidden'
            }
          >
          {/* Left Sidebar / Mobile List & Info Pages View */}
          <section
            aria-label="Comparateur de prix et filtres"
            className={`flex flex-col bg-[#F8F7F4] lg:border-r lg:border-stone-200 lg:h-full lg:overflow-hidden ${
              activeTab === 'map' ? 'hidden lg:flex' : 'flex min-h-[calc(100dvh-108px)] pb-16 lg:pb-0'
            }`}
          >
            {activeTab === 'admin' ? (
              <AdminSecurityPage
                spots={allSpots}
                pagesConfig={pagesConfig}
                onPagesConfigUpdated={setPagesConfig}
                onClearPromo={handleClearPromo}
                onDeleteCustomSpot={handleDeleteCustomSpot}
                onOpenSpotDetail={(spot) => setDetailSpot(spot)}
              />
            ) : activeTab === 'stats' ||
                activeTab === 'download' ||
                activeTab === 'about' ||
                activeTab === 'best_spot' ||
                activeTab === 'partners' ? (
              <InfoPages
                activeTab={activeTab}
                allSpots={allSpots}
                stats={stats}
                activeCommune={filters.commune}
                onSelectTab={setActiveTab}
                onSelectCommune={(commune) =>
                  setFilters((prev) => ({ ...prev, commune }))
                }
                onOpenSpotDetail={(spot) => setDetailSpot(spot)}
                onSelectBreweryFilter={(target) => {
                  setFilters((prev) => ({
                    ...prev,
                    bracongoFlagshipOnly: target === 'Bracongo',
                    bralimaFlagshipOnly: target === 'Bralima',
                    brand: target === 'Brasimba' ? 'simba' : 'all',
                    mobileMoneyOnly: target === 'mobile_money' ? true : prev.mobileMoneyOnly,
                  }));
                  setActiveTab('prices');
                }}
              />
            ) : (
            <>
              <FilterStrip
                filters={filters}
                onChange={setFilters}
                onSubmitSearch={(q) => void searchByText(q)}
              />

              {/* Compact unboxed metrics & contributor bar */}
              <div className="px-4 py-2.5 bg-white border-b border-stone-200 flex items-center justify-between gap-2 text-xs text-stone-600">
                <div className="flex items-center gap-2 min-w-0 truncate">
                  <span className="font-mono font-semibold text-stone-900 tabular-nums">
                    {filteredSpots.length}
                  </span>
                  <span>spots</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-amber-700 tabular-nums">
                    {happyHourSpotsCount}
                  </span>
                  <span>Actions Bière</span>
                  {isUsingOfflineCache && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-medium">Cache local</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-stone-800 font-medium">
                  <Award className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{stats.points} pts</span>
                  <span className="hidden sm:inline text-stone-500">· {badge}</span>
                </div>
              </div>

              {geoError && (
                <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {geoError}
                </div>
              )}

              {/* Scrollable spots list + Recharts commune price comparator */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeTab === 'happy_hours' ? (
                  <ActionBiereView
                    confirmedSpots={filteredSpots}
                    discoveredPromoSpots={discoveredPromoSpots}
                    activeCommune={filters.commune}
                    selectedBrand={filters.brand}
                    favoriteIds={favoriteIds}
                    isLoading={promoLoading || placesLoading}
                    onOpenDetail={(s) => setDetailSpot(s)}
                    onToggleFavorite={handleToggleFavorite}
                    onRouteTo={(s) => handleRouteTo(s, 'WALKING')}
                    onRefreshPromos={() => void searchPromoBars(filters.commune, true)}
                    onOpenAddPromoSpot={() => setIsAddModalOpen(true)}
                  />
                ) : (
                  <>
                    {activeTab !== 'favorites' && (
                      <CommunePriceChart
                        spots={allSpots}
                        selectedBrand={filters.brand}
                        bralimaFlagshipOnly={filters.bralimaFlagshipOnly}
                        bracongoFlagshipOnly={filters.bracongoFlagshipOnly}
                        activeCommune={filters.commune}
                        onSelectCommune={(commune) =>
                          setFilters((prev) => ({ ...prev, commune }))
                        }
                      />
                    )}

                    {placesLoading ? (
                      <div className="space-y-3" aria-live="polite">
                        {[1, 2, 3].map((idx) => (
                          <div
                            key={idx}
                            className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 animate-pulse"
                          >
                            <div className="h-4 w-2/3 bg-stone-200 rounded" />
                            <div className="h-3 w-1/2 bg-stone-100 rounded" />
                            <div className="h-9 w-full bg-stone-100 rounded-xl" />
                          </div>
                        ))}
                      </div>
                    ) : placesError && filteredSpots.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center space-y-3">
                        <p className="text-sm text-stone-700">{placesError}</p>
                        <button
                          type="button"
                          onClick={retryPlaces}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Réessayer</span>
                        </button>
                      </div>
                    ) : filteredSpots.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center space-y-3">
                        <Beer className="w-8 h-8 text-stone-400 mx-auto" aria-hidden="true" />
                        <h3 className="font-display text-base font-bold text-stone-900">
                          {activeTab === 'favorites'
                            ? 'Aucun favori enregistré'
                            : 'Aucun spot trouvé pour ces critères'}
                        </h3>
                        <p className="text-xs text-stone-600 max-w-xs mx-auto">
                          Essayez une autre commune ou ajoutez directement un nganda / dépôt-bar du quartier.
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsAddModalOpen(true)}
                          className="inline-flex items-center justify-center min-h-[42px] px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                        >
                          Ajouter un spot (+50 pts)
                        </button>
                      </div>
                    ) : (
                      filteredSpots.map((spot) => (
                        <SpotCard
                          key={spot.id}
                          spot={spot}
                          selectedBrand={filters.brand}
                          isFavorite={favoriteIds.includes(spot.id)}
                          onOpenDetail={(s) => setDetailSpot(s)}
                          onToggleFavorite={handleToggleFavorite}
                          onRouteTo={(s) => handleRouteTo(s, 'WALKING')}
                        />
                      ))
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </section>

        {/* Right Column / Mobile Interactive Map Canvas */}
        <section
          aria-label="Carte interactive de Kinshasa"
          className={`flex-col lg:h-full ${
            activeTab === 'map' ? 'flex h-[calc(100dvh-108px)] lg:h-full' : 'hidden lg:flex'
          }`}
        >
          {/* Mobile compact filter strip above map */}
          <div className="lg:hidden">
            <FilterStrip
              filters={filters}
              onChange={setFilters}
              onSubmitSearch={(q) => void searchByText(q)}
            />
          </div>

          <div className="relative flex-1 min-h-[380px]">
            {MAPS_API_KEY ? (
              <KinshasaMapView
                spots={filteredSpots}
                selectedSpot={selectedMapSpot}
                selectedBrand={filters.brand}
                activeCommune={filters.commune}
                userLocation={userLocation}
                geoStatus={geoStatus}
                isPickingLocation={isPickingLocation}
                pickedCoords={pickedCoords}
                routeSummary={routeSummary}
                routeLoading={routeLoading}
                routeError={routeError}
                onSelectSpot={setSelectedMapSpot}
                onOpenDetail={(s) => setDetailSpot(s)}
                onRequestLocation={startTracking}
                onSearchArea={searchArea}
                onMapPickLocation={handleMapPickLocation}
                onCancelPickLocation={() => setIsPickingLocation(false)}
                onRouteTo={handleRouteTo}
                onClearRoute={clearRoute}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-stone-100">
                <MapPin className="w-10 h-10 text-amber-600 mb-3" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-stone-900">
                  Carte Google Maps en attente de clé API
                </h2>
                <p className="mt-1 text-sm text-stone-600 max-w-md">
                  Configurez la variable VITE_GOOGLE_MAPS_API_KEY pour afficher la carte en temps réel de Kinshasa. Vous pouvez déjà ajouter et comparer vos spots locaux.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
        </>
      )}

      {!detailSpot && (
        <>
          <ActionTickerBanner
            spots={allSpots}
            onOpenDetail={(s) => setDetailSpot(s)}
          />
          <MobileBottomNav
            activeTab={activeTab}
            enabledPages={pagesConfig.enabledPages}
            onSelectTab={setActiveTab}
            onOpenAddSpot={() => setIsAddModalOpen(true)}
            happyHourCount={happyHourSpotsCount}
            favoritesCount={favoriteIds.length}
          />
        </>
      )}

      <OfflineIndicator />

      <AddSpotModal
        isOpen={isAddModalOpen}
        activeCommune={filters.commune}
        userLocation={userLocation}
        pickedCoords={pickedCoords}
        defaultHappyHourActive={activeTab === 'happy_hours'}
        onClose={() => {
          setIsAddModalOpen(false);
          setPickedCoords(null);
        }}
        onStartMapPick={handleStartMapPick}
        onCreateSpot={handleCreateCustomSpot}
      />

      <AlertsPanelModal
        isOpen={isAlertsModalOpen}
        preferences={alertPreferences}
        alerts={localAlerts}
        permission={pushPermission}
        onClose={() => setIsAlertsModalOpen(false)}
        onToggleEnabled={() =>
          updateAlertPreferences((prev) => ({ ...prev, enabled: !prev.enabled }))
        }
        onTogglePriceDrops={() =>
          updateAlertPreferences((prev) => ({
            ...prev,
            notifyPriceDrops: !prev.notifyPriceDrops,
          }))
        }
        onToggleHappyHours={() =>
          updateAlertPreferences((prev) => ({
            ...prev,
            notifyHappyHours: !prev.notifyHappyHours,
          }))
        }
        onToggleCommune={toggleWatchedCommune}
        onRequestPermission={() => void requestPushPermission()}
        onSendTestAlert={() => sendTestAlert(filters.commune, filteredSpots[0] ?? allSpots[0])}
        onMarkAllRead={markAllRead}
        onClearAlerts={clearAlerts}
        onSelectAlertSpot={handleSelectAlertSpot}
      />

      <LocalAlertToast
        alert={activeToast}
        onViewSpot={handleSelectAlertSpot}
        onDismiss={dismissToast}
      />

      {pagesConfig.chatbotEnabled &&
        !(pagesConfig.maintenanceMode && activeTab !== 'admin') && (
          <HelpChatbotWidget
            isOnline={isOnline}
            context={chatbotContext}
            hasBanner={allSpots.some((s) => s.community?.happyHourActive)}
            onAdminVisibilityChange={handleAdminVisibilityChange}
          />
        )}
    </div>
  );
};

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  if (!MAPS_API_KEY) {
    return <KinshasaAppShell quotaExceeded={quotaExceeded} />;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="fr"
      region="CD"
      libraries={['places', 'marker', 'routes']}
    >
      <KinshasaAppShell quotaExceeded={quotaExceeded} />
    </APIProvider>
  );
}
