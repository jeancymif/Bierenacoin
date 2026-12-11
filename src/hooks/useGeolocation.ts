import { useCallback, useEffect, useRef, useState } from 'react';

export type GeolocationStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unavailable';

export interface UserCoordinates {
  lat: number;
  lng: number;
  accuracy?: number;
  isOutsideKinshasa: boolean;
}

function isInsideKinshasaBounds(lat: number, lng: number): boolean {
  return lat >= -4.6 && lat <= -4.1 && lng >= 15.05 && lng <= 15.6;
}

export function useGeolocation() {
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [userLocation, setUserLocation] = useState<UserCoordinates | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startTracking = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage('Géolocalisation non prise en charge sur cet appareil.');
      return;
    }

    stopTracking();
    setStatus('requesting');
    setErrorMessage(null);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        setUserLocation({
          lat: latitude,
          lng: longitude,
          accuracy,
          isOutsideKinshasa: !isInsideKinshasaBounds(latitude, longitude),
        });
        setStatus('active');
        setErrorMessage(null);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage('Autorisation GPS refusée. Sélectionnez une commune ci-dessous.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setStatus('unavailable');
          setErrorMessage('Signal GPS indisponible pour le moment.');
        } else {
          setStatus('unavailable');
          setErrorMessage('Délai GPS dépassé. Réessayez ou choisissez une commune.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 15000,
      }
    );
  }, [stopTracking]);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  return {
    status,
    userLocation,
    errorMessage,
    startTracking,
    stopTracking,
  };
}
