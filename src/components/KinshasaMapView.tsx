import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapMouseEvent,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Beer, Crosshair, Flame, MessageCircle, Navigation, RefreshCw, X } from 'lucide-react';
import {
  BEER_CATALOG,
  formatCdf,
  formatDistance,
  KINSHASA_COMMUNES,
  KINSHASA_DEFAULT_CENTER,
} from '../data/kinshasaCatalog';
import { GeolocationStatus, UserCoordinates } from '../hooks/useGeolocation';
import { ActiveRouteSummary } from '../hooks/useRouteCalculator';
import { BarSpot, BeerBrandId, CommuneId } from '../types/kinbiere';
import { buildWhatsAppShareUrl } from '../utils/whatsappShare';

interface SpotMarkerProps {
  spot: BarSpot;
  selectedBrand: BeerBrandId | 'all';
  isSelected: boolean;
  isCheapest: boolean;
  isMostExpensive: boolean;
  onSelectSpot: (spot: BarSpot) => void;
  onOpenDetail: (spot: BarSpot) => void;
  onRouteTo: (spot: BarSpot) => void;
}

function getSpotHeadlinePrice(
  spot: BarSpot,
  selectedBrand: BeerBrandId | 'all'
): { price?: number; brandLabel?: string } {
  const prices = spot.community?.prices;
  if (!prices) return {};

  if (selectedBrand !== 'all') {
    const p = prices[selectedBrand];
    const item = BEER_CATALOG.find((b) => b.id === selectedBrand);
    return p ? { price: p, brandLabel: item?.name } : {};
  }

  let bestPrice = Infinity;
  let bestBrand: string | undefined;
  for (const item of BEER_CATALOG) {
    const val = prices[item.id];
    if (typeof val === 'number' && val < bestPrice) {
      bestPrice = val;
      bestBrand = item.name;
    }
  }
  if (!Number.isFinite(bestPrice)) return {};
  return { price: bestPrice, brandLabel: bestBrand };
}

const SpotMarker: React.FC<SpotMarkerProps> = ({
  spot,
  selectedBrand,
  isSelected,
  isCheapest,
  isMostExpensive,
  onSelectSpot,
  onOpenDetail,
  onRouteTo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const { price, brandLabel } = getSpotHeadlinePrice(spot, selectedBrand);
  const isHappyHour = Boolean(spot.community?.happyHourActive);

  const markerTone = isCheapest
    ? {
        pill: isSelected
          ? 'bg-blue-700 text-white border-stone-900 scale-110 ring-2 ring-white shadow-xl'
          : 'bg-blue-600 text-white border-blue-200 hover:bg-blue-700 hover:scale-105',
        tail: isSelected
          ? 'bg-blue-700 border-stone-900'
          : 'bg-blue-600 border-blue-200',
      }
    : isMostExpensive
      ? {
          pill: isSelected
            ? 'bg-amber-500 text-stone-950 border-stone-900 scale-110 ring-2 ring-white shadow-xl'
            : 'bg-amber-400 text-stone-950 border-amber-200 hover:bg-amber-500 hover:scale-105',
          tail: isSelected
            ? 'bg-amber-500 border-stone-900'
            : 'bg-amber-400 border-amber-200',
        }
      : isHappyHour
        ? {
            pill: isSelected
              ? 'bg-emerald-700 text-white border-stone-900 scale-110 ring-2 ring-white shadow-xl'
              : 'bg-emerald-600 text-white border-emerald-200 hover:bg-emerald-700 hover:scale-105',
            tail: isSelected
              ? 'bg-emerald-700 border-stone-900'
              : 'bg-emerald-600 border-emerald-200',
          }
        : {
            pill: isSelected
              ? 'bg-orange-600 text-white border-stone-900 scale-110 ring-2 ring-white shadow-xl'
              : 'bg-orange-500 text-white border-orange-200 hover:bg-orange-600 hover:scale-105',
            tail: isSelected
              ? 'bg-orange-600 border-stone-900'
              : 'bg-orange-500 border-orange-200',
          };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: spot.lat, lng: spot.lng }}
        onClick={() => onSelectSpot(spot)}
        title={spot.name}
        zIndex={isSelected ? 30 : isCheapest || isMostExpensive ? 25 : isHappyHour ? 20 : 10}
      >
        <div className="relative inline-flex flex-col items-center">
          <div
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl shadow-md border text-xs font-mono font-bold tabular-nums transition-transform cursor-pointer whitespace-nowrap ${markerTone.pill}`}
          >
            <Beer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {price
                ? `${new Intl.NumberFormat('fr-CD').format(price)} FC`
                : 'Prix ?'}
            </span>
            {isHappyHour && (
              <span className="font-sans text-[10px] font-bold bg-white/20 px-1 rounded">
                Action
              </span>
            )}
          </div>
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 -mt-1.5 rotate-45 border-r border-b ${markerTone.tail}`}
          />
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={() => onSelectSpot(spot)}
          maxWidth={260}
        >
          <div className="p-1 text-stone-900 space-y-1.5">
            <div className="font-display font-bold text-sm leading-snug">
              {spot.name}
            </div>
            <div className="text-xs text-stone-600">
              {spot.community?.landmark || spot.address}
            </div>
            {price && (
              <div className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                {brandLabel}: {formatCdf(price)}
              </div>
            )}
            {spot.community?.happyHourActive && spot.community.happyHourPromo && (
              <div className="text-xs font-medium text-amber-800 bg-amber-50 px-2 py-1 rounded">
                {spot.community.happyHourPromo}
              </div>
            )}
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenDetail(spot)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-medium hover:bg-stone-800 cursor-pointer"
              >
                Prix &amp; infos
              </button>
              <button
                type="button"
                onClick={() => onRouteTo(spot)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-300 text-stone-800 text-xs font-medium hover:bg-stone-50 cursor-pointer"
              >
                Y aller
              </button>
              <a
                href={buildWhatsAppShareUrl(spot)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Partager ${spot.name} sur WhatsApp`}
                title="Partager sur WhatsApp"
                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center justify-center"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface KinshasaMapViewProps {
  spots: BarSpot[];
  selectedSpot: BarSpot | null;
  selectedBrand: BeerBrandId | 'all';
  activeCommune: CommuneId;
  userLocation: UserCoordinates | null;
  geoStatus: GeolocationStatus;
  isPickingLocation: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  routeSummary: ActiveRouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  onSelectSpot: (spot: BarSpot | null) => void;
  onOpenDetail: (spot: BarSpot) => void;
  onRequestLocation: () => void;
  onSearchArea: (lat: number, lng: number) => void;
  onMapPickLocation: (coords: { lat: number; lng: number }) => void;
  onCancelPickLocation: () => void;
  onRouteTo: (spot: BarSpot, mode?: 'WALKING' | 'DRIVING') => void;
  onClearRoute: () => void;
}

export const KinshasaMapView: React.FC<KinshasaMapViewProps> = ({
  spots,
  selectedSpot,
  selectedBrand,
  activeCommune,
  userLocation,
  geoStatus,
  isPickingLocation,
  pickedCoords,
  routeSummary,
  routeLoading,
  routeError,
  onSelectSpot,
  onOpenDetail,
  onRequestLocation,
  onSearchArea,
  onMapPickLocation,
  onCancelPickLocation,
  onRouteTo,
  onClearRoute,
}) => {
  const map = useMap();
  const [hasPannedToUser, setHasPannedToUser] = useState(false);

  const lowestVisiblePrice = useMemo(() => {
    let min = Infinity;
    for (const s of spots) {
      const { price } = getSpotHeadlinePrice(s, selectedBrand);
      if (typeof price === 'number' && price > 0 && price < min) {
        min = price;
      }
    }
    return Number.isFinite(min) ? min : null;
  }, [spots, selectedBrand]);

  const mostExpensivePrice = useMemo(() => {
    let max = -1;
    for (const s of spots) {
      const { price } = getSpotHeadlinePrice(s, selectedBrand);
      if (typeof price === 'number' && price > max) {
        max = price;
      }
    }
    return max > 0 ? max : null;
  }, [spots, selectedBrand]);

  // Pan map when activeCommune changes
  useEffect(() => {
    if (!map) return;
    if (activeCommune === 'all') {
      map.panTo(KINSHASA_DEFAULT_CENTER);
      map.setZoom(13);
      return;
    }
    const found = KINSHASA_COMMUNES.find((c) => c.id === activeCommune);
    if (found) {
      map.panTo(found.center);
      map.setZoom(14);
    }
  }, [map, activeCommune]);

  // Pan map once when live GPS activates inside Kinshasa
  useEffect(() => {
    if (!map || !userLocation || hasPannedToUser) return;
    if (!userLocation.isOutsideKinshasa) {
      map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
      map.setZoom(15);
      setHasPannedToUser(true);
    }
  }, [map, userLocation, hasPannedToUser]);

  const handleCenterOnUser = () => {
    onRequestLocation();
    if (map && userLocation && !userLocation.isOutsideKinshasa) {
      map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
      map.setZoom(15);
    }
  };

  const handleExploreCurrentView = () => {
    if (!map) return;
    const center = map.getCenter();
    if (!center) return;
    onSearchArea(center.lat(), center.lng());
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    if (isPickingLocation && ev.detail.latLng) {
      onMapPickLocation({
        lat: ev.detail.latLng.lat,
        lng: ev.detail.latLng.lng,
      });
    } else if (selectedSpot) {
      onSelectSpot(null);
    }
  };

  return (
    <div className="relative w-full h-full min-h-[380px] bg-stone-200 overflow-hidden">
      <div className="absolute inset-0">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={KINSHASA_DEFAULT_CENTER}
          defaultZoom={13}
          gestureHandling="greedy"
          disableDefaultUI={true}
          zoomControl={true}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
        {/* Real-time GPS user marker */}
        {userLocation && !userLocation.isOutsideKinshasa && (
          <AdvancedMarker
            position={{ lat: userLocation.lat, lng: userLocation.lng }}
            title="Votre position actuelle"
            zIndex={50}
          >
            <div className="relative flex items-center justify-center">
              <span className="w-7 h-7 rounded-full bg-blue-500/25 animate-ping absolute" />
              <span className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md relative" />
            </div>
          </AdvancedMarker>
        )}

        {/* Custom pin-drop preview when adding a nganda */}
        {pickedCoords && (
          <AdvancedMarker position={pickedCoords} title="Nouveau spot" zIndex={45}>
            <div className="px-2 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold shadow-lg border border-emerald-900">
              Nouveau Nganda
            </div>
          </AdvancedMarker>
        )}

        {/* Bar & Nganda markers */}
        {spots.map((spot) => {
          const { price } = getSpotHeadlinePrice(spot, selectedBrand);
          const isCheapest =
            lowestVisiblePrice !== null &&
            typeof price === 'number' &&
            price === lowestVisiblePrice;
          const isMostExpensive =
            mostExpensivePrice !== null &&
            typeof price === 'number' &&
            price === mostExpensivePrice &&
            price !== lowestVisiblePrice;
          return (
            <SpotMarker
              key={spot.id}
              spot={spot}
              selectedBrand={selectedBrand}
              isSelected={selectedSpot?.id === spot.id}
              isCheapest={isCheapest}
              isMostExpensive={isMostExpensive}
              onSelectSpot={(clicked) =>
                onSelectSpot(selectedSpot?.id === clicked.id ? null : clicked)
              }
              onOpenDetail={onOpenDetail}
              onRouteTo={(target) => onRouteTo(target, 'WALKING')}
            />
          );
        })}
        </GoogleMap>
      </div>

      {/* Top map overlay: Pick-location prompt or complete 4-color legend */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div className="flex flex-col items-start gap-2 min-w-0">
          {isPickingLocation && (
            <div className="pointer-events-auto flex items-center justify-between gap-3 w-full max-w-md bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs">
              <span className="font-medium">
                Touchez la carte pour placer votre nganda ou dépôt-bar
              </span>
              <button
                type="button"
                onClick={onCancelPickLocation}
                className="min-h-[36px] px-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}

          {/* Complete map marker color legend with most expensive */}
          <div
            aria-label="Légende de la carte"
            className="pointer-events-auto inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-stone-200 shadow-md text-[11px] font-medium text-stone-800"
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-orange-200 shrink-0"
              />
              <span>Prix bière</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-emerald-600 ring-2 ring-emerald-200 shrink-0"
              />
              <span>Bar avec action</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-blue-200 shrink-0"
              />
              <span>Prix le plus bas</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-amber-200 shrink-0"
              />
              <span>Prix le plus cher</span>
            </span>
          </div>
        </div>

        {/* GPS locate button */}
        <button
          type="button"
          onClick={handleCenterOnUser}
          aria-label="Activer ma géolocalisation en temps réel"
          className={`pointer-events-auto shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl shadow-md border text-xs font-semibold transition-colors cursor-pointer ${
            geoStatus === 'active'
              ? 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700'
              : 'bg-white/95 backdrop-blur-md text-stone-900 border-stone-200 hover:bg-white'
          }`}
        >
          <Crosshair className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">
            {geoStatus === 'requesting'
              ? 'Localisation...'
              : geoStatus === 'active'
                ? 'GPS actif'
                : 'Me localiser'}
          </span>
        </button>
      </div>

      {/* Active Route overlay card */}
      {(routeSummary || routeLoading || routeError) && (
        <div className="absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:w-96 bg-white/95 backdrop-blur-md rounded-2xl border border-stone-200 shadow-xl p-3.5 z-20">
          {routeLoading ? (
            <div className="text-xs font-medium text-stone-600">
              Calcul du meilleur trajet à Kinshasa...
            </div>
          ) : routeError ? (
            <div className="flex items-center justify-between gap-3 text-xs text-red-700">
              <span>{routeError}</span>
              <button
                type="button"
                onClick={onClearRoute}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : routeSummary ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-amber-700 flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Itinéraire vers {routeSummary.destinationName}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-mono font-bold text-stone-900 tabular-nums">
                    {formatDistance(routeSummary.distanceMeters)} ·{' '}
                    {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearRoute}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
                  aria-label="Effacer l’itinéraire"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {selectedSpot && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRouteTo(selectedSpot, 'WALKING')}
                    className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      routeSummary.travelMode === 'WALKING'
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    À pied
                  </button>
                  <button
                    type="button"
                    onClick={() => onRouteTo(selectedSpot, 'DRIVING')}
                    className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      routeSummary.travelMode === 'DRIVING'
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    Taxi / Moto
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* GPS outside Kinshasa gentle hint */}
      {userLocation?.isOutsideKinshasa && !routeSummary && (
        <div className="hidden sm:flex absolute bottom-4 left-4 items-center gap-2 rounded-xl bg-stone-900/90 text-stone-100 px-3 py-2 text-xs shadow-md">
          <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>GPS hors Kinshasa — Carte centrée sur les communes de Kinshasa.</span>
        </div>
      )}
    </div>
  );
};
