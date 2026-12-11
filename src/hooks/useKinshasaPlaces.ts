import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { inferNearestCommune, KINSHASA_COMMUNES } from '../data/kinshasaCatalog';
import { BarSpot, CommuneId } from '../types/kinbiere';
import { loadOfflinePlacesCache, saveOfflinePlacesCache } from '../utils/storage';

function checkAndSignalQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('QuotaExceededError')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function mapPlaceToBarSpot(
  place: google.maps.places.Place,
  fallbackCommune: Exclude<CommuneId, 'all'>
): BarSpot | null {
  const loc = place.location;
  if (!loc || !place.id) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const inferred = inferNearestCommune(lat, lng);
  return {
    id: place.id,
    name: place.displayName || 'Bar / Terrasse',
    address: place.formattedAddress || 'Kinshasa, RDC',
    lat,
    lng,
    commune: fallbackCommune || inferred,
    source: 'google_places',
    rating: typeof place.rating === 'number' ? place.rating : undefined,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
    googleMapsURI: place.googleMapsURI || undefined,
  };
}

export function useKinshasaPlaces(
  activeCommune: CommuneId,
  isOnline: boolean
) {
  const placesLib = useMapsLibrary('places');
  const [places, setPlaces] = useState<BarSpot[]>([]);
  const [promoPlaces, setPromoPlaces] = useState<BarSpot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [promoLoading, setPromoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState(false);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const lastPromoKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{ places: google.maps.places.Place[] }>;
  } | null>(null);
  const requestSeqRef = useRef(0);

  const targetCommuneId: Exclude<CommuneId, 'all'> =
    activeCommune === 'all' ? 'matonge' : activeCommune;
  const communeObj =
    KINSHASA_COMMUNES.find((c) => c.id === targetCommuneId) ?? KINSHASA_COMMUNES[1];
  const centerLat = communeObj.center.lat;
  const centerLng = communeObj.center.lng;
  const searchRadius = Math.min(communeObj.radiusMeters, 50000);

  const runNearbySearch = useCallback(
    async (
      lat: number,
      lng: number,
      radiusMeters: number,
      communeKey: Exclude<CommuneId, 'all'>,
      forceRefresh = false
    ) => {
      if (!isOnline) {
        const cached = loadOfflinePlacesCache(communeKey);
        setPlaces(cached);
        setIsUsingOfflineCache(true);
        setIsLoading(false);
        return;
      }

      if (!placesLib) return;

      const clampedRadius = Math.min(Math.max(radiusMeters, 500), 50000);
      const requestKey = `${communeKey}:${lat.toFixed(4)},${lng.toFixed(4)}:${clampedRadius}`;
      if (!forceRefresh && lastFetchedKeyRef.current === requestKey) return;

      const seq = ++requestSeqRef.current;
      let activePromise: Promise<{ places: google.maps.places.Place[] }>;

      if (!forceRefresh && inFlightRef.current?.key === requestKey) {
        activePromise = inFlightRef.current.promise;
      } else {
        const request: google.maps.places.SearchNearbyRequest = {
          fields: [
            'id',
            'displayName',
            'location',
            'formattedAddress',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          locationRestriction: {
            center: { lat, lng },
            radius: clampedRadius,
          },
          includedPrimaryTypes: ['bar', 'night_club', 'pub', 'restaurant'],
          maxResultCount: 16,
          rankPreference: placesLib.SearchNearbyRankPreference.POPULARITY,
          language: 'fr',
          region: 'cd',
        };
        activePromise = placesLib.Place.searchNearby(request);
        inFlightRef.current = { key: requestKey, promise: activePromise };
      }

      setIsLoading(true);
      setError(null);
      setIsUsingOfflineCache(false);

      try {
        const { places: rawPlaces } = await activePromise;
        if (seq !== requestSeqRef.current) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const mapped = (rawPlaces ?? [])
          .map((p) => mapPlaceToBarSpot(p, inferNearestCommune(lat, lng)))
          .filter((item): item is BarSpot => item !== null);

        setPlaces(mapped);
        saveOfflinePlacesCache(communeKey, mapped);
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        checkAndSignalQuotaError(err);

        const cached = loadOfflinePlacesCache(communeKey);
        if (cached.length > 0) {
          setPlaces(cached);
          setIsUsingOfflineCache(true);
        } else {
          setError('Impossible de charger les bars Google Maps pour cette zone.');
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [placesLib, isOnline]
  );

  useEffect(() => {
    void runNearbySearch(centerLat, centerLng, searchRadius, targetCommuneId, false);
  }, [runNearbySearch, centerLat, centerLng, searchRadius, targetCommuneId]);

  const searchArea = useCallback(
    (lat: number, lng: number) => {
      const inferred = inferNearestCommune(lat, lng);
      void runNearbySearch(lat, lng, 2500, inferred, true);
    },
    [runNearbySearch]
  );

  const searchByText = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed || !placesLib || !isOnline) return;
      const requestKey = `text:${trimmed.toLowerCase()}:${targetCommuneId}`;
      if (lastFetchedKeyRef.current === requestKey) return;
      lastFetchedKeyRef.current = requestKey;

      const seq = ++requestSeqRef.current;
      setIsLoading(true);
      setError(null);

      try {
        const { places: rawPlaces } = await placesLib.Place.searchByText({
          textQuery: `${trimmed} bar terrasse Kinshasa`,
          fields: [
            'id',
            'displayName',
            'location',
            'formattedAddress',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          locationBias: {
            center: { lat: centerLat, lng: centerLng },
            radius: 12000,
          },
          maxResultCount: 14,
          language: 'fr',
          region: 'cd',
        });
        if (seq !== requestSeqRef.current) return;

        const mapped = (rawPlaces ?? [])
          .map((p) => mapPlaceToBarSpot(p, targetCommuneId))
          .filter((item): item is BarSpot => item !== null);
        if (mapped.length > 0) {
          setPlaces(mapped);
        }
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;
        checkAndSignalQuotaError(err);
        setError('Recherche temporairement indisponible.');
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    },
    [placesLib, isOnline, targetCommuneId, centerLat, centerLng]
  );

  const fetchPlacePhoto = useCallback(
    async (placeId: string): Promise<{ photoUri?: string; attribution?: string }> => {
      if (!placesLib || !isOnline) return {};
      try {
        const place = new placesLib.Place({ id: placeId });
        await place.fetchFields({ fields: ['photos'] });
        if (place.photos && place.photos.length > 0) {
          const photo = place.photos[0];
          const uri = photo.getURI({ maxHeight: 420 });
          const attr = photo.authorAttributions?.[0]?.displayName;
          return { photoUri: uri, attribution: attr };
        }
      } catch (err: unknown) {
        checkAndSignalQuotaError(err);
      }
      return {};
    },
    [placesLib, isOnline]
  );

  const searchPromoBars = useCallback(
    async (communeFilter: CommuneId, forceRefresh = false) => {
      if (!isOnline) {
        setPromoPlaces(loadOfflinePlacesCache(`promo:${communeFilter}`));
        return;
      }
      if (!placesLib) return;

      const communeObjTarget =
        communeFilter !== 'all'
          ? KINSHASA_COMMUNES.find((c) => c.id === communeFilter)
          : undefined;
      const communeName = communeObjTarget ? communeObjTarget.name : 'Kinshasa';
      const biasCenter = communeObjTarget ? communeObjTarget.center : { lat: centerLat, lng: centerLng };
      const promoKey = `promo:${communeFilter}`;
      if (!forceRefresh && lastPromoKeyRef.current === promoKey) return;
      lastPromoKeyRef.current = promoKey;

      setPromoLoading(true);
      try {
        const { places: rawPlaces } = await placesLib.Place.searchByText({
          textQuery: `bar happy hour promotion bière terrasse ${communeName} Kinshasa`,
          fields: [
            'id',
            'displayName',
            'location',
            'formattedAddress',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          locationBias: {
            center: biasCenter,
            radius: communeObjTarget ? 3500 : 12000,
          },
          maxResultCount: 14,
          language: 'fr',
          region: 'cd',
        });

        const mapped = (rawPlaces ?? [])
          .map((p) =>
            mapPlaceToBarSpot(
              p,
              communeFilter === 'all' ? 'matonge' : communeFilter
            )
          )
          .filter((item): item is BarSpot => item !== null);

        setPromoPlaces(mapped);
        saveOfflinePlacesCache(`promo:${communeFilter}`, mapped);
      } catch (err: unknown) {
        checkAndSignalQuotaError(err);
        const cached = loadOfflinePlacesCache(`promo:${communeFilter}`);
        if (cached.length > 0) {
          setPromoPlaces(cached);
        }
      } finally {
        setPromoLoading(false);
      }
    },
    [placesLib, isOnline, centerLat, centerLng]
  );

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    void runNearbySearch(centerLat, centerLng, searchRadius, targetCommuneId, true);
  }, [runNearbySearch, centerLat, centerLng, searchRadius, targetCommuneId]);

  return {
    places,
    promoPlaces,
    isLoading,
    promoLoading,
    error,
    isUsingOfflineCache,
    searchArea,
    searchByText,
    searchPromoBars,
    fetchPlacePhoto,
    retry,
  };
}
