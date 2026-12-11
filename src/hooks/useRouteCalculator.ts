import { useCallback, useEffect, useRef, useState } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';

export interface ActiveRouteSummary {
  destinationId: string;
  destinationName: string;
  distanceMeters: number;
  durationMillis: number;
  travelMode: 'WALKING' | 'DRIVING';
}

export function useRouteCalculator() {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const [summary, setSummary] = useState<ActiveRouteSummary | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearRoute = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    lastFetchedKeyRef.current = null;
    setSummary(null);
    setError(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  const computeRoute = useCallback(
    async (
      origin: { lat: number; lng: number },
      destination: { id: string; name: string; lat: number; lng: number },
      travelMode: 'WALKING' | 'DRIVING' = 'WALKING'
    ) => {
      if (!routesLib || !map) return;

      const requestKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}:${travelMode}`;
      if (lastFetchedKeyRef.current === requestKey) return;
      lastFetchedKeyRef.current = requestKey;
      const reqId = ++requestIdRef.current;

      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      setIsLoading(true);
      setError(null);

      try {
        const response = await routesLib.Route.computeRoutes({
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: destination.lat, lng: destination.lng },
          travelMode,
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        });

        if (reqId !== requestIdRef.current) return;

        const primaryRoute = response.routes?.[0];
        if (!primaryRoute) {
          setError('Itinéraire introuvable.');
          setSummary(null);
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#d97706',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 64);
        }

        setSummary({
          destinationId: destination.id,
          destinationName: destination.name,
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          travelMode,
        });
      } catch (err: unknown) {
        if (reqId !== requestIdRef.current) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError('Calcul d’itinéraire indisponible pour le moment.');
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [routesLib, map]
  );

  return {
    computeRoute,
    clearRoute,
    summary,
    isLoading,
    error,
  };
}
