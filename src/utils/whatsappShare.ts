import {
  BEER_CATALOG,
  formatCdf,
  formatDistance,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import { isSafeExternalHttpsUrl } from '../schemas/spotSchema';
import { BarSpot } from '../types/kinbiere';

/**
 * Construit un lien Google Maps sécurisé d'itinéraire vers les coordonnées du spot.
 */
export function buildGoogleMapsDirectionsUrl(spot: Pick<BarSpot, 'lat' | 'lng'>): string {
  const lat = Number.isFinite(spot.lat) ? spot.lat.toFixed(6) : '-4.331700';
  const lng = Number.isFinite(spot.lng) ? spot.lng.toFixed(6) : '15.313900';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

/**
 * Construit le texte formaté à partager sur WhatsApp (coordonnées, itinéraire et prix).
 */
export function buildWhatsAppSpotMessage(spot: BarSpot): string {
  const communeName =
    KINSHASA_COMMUNES.find((c) => c.id === spot.commune)?.name ?? 'Kinshasa';
  const latStr = Number.isFinite(spot.lat) ? spot.lat.toFixed(5) : '-4.33170';
  const lngStr = Number.isFinite(spot.lng) ? spot.lng.toFixed(5) : '15.31390';
  const directionsUrl = buildGoogleMapsDirectionsUrl(spot);

  const lines: string[] = [
    `🍺 *Sortie BièreNaCoin — ${spot.name}*`,
    `📍 Commune : ${communeName}`,
  ];

  if (spot.community?.landmark) {
    lines.push(`🧭 Repère : ${spot.community.landmark}`);
  } else if (spot.address) {
    lines.push(`🏠 Adresse : ${spot.address}`);
  }

  if (typeof spot.distanceMeters === 'number') {
    lines.push(`📏 Distance : ${formatDistance(spot.distanceMeters)}`);
  }

  lines.push(`🛰️ Coordonnées GPS : ${latStr}, ${lngStr}`);
  lines.push(`🗺️ Itinéraire Google Maps : ${directionsUrl}`);

  if (isSafeExternalHttpsUrl(spot.googleMapsURI)) {
    lines.push(`📌 Fiche lieu : ${spot.googleMapsURI}`);
  }

  const priceLines: string[] = [];
  if (spot.community?.prices) {
    for (const beer of BEER_CATALOG) {
      const price = spot.community.prices[beer.id];
      if (typeof price === 'number' && Number.isFinite(price)) {
        priceLines.push(`• ${beer.name} (${beer.format}) : ${formatCdf(price)}`);
      }
    }
  }

  if (priceLines.length > 0) {
    lines.push('', '💰 *Prix relevés (CDF) :*', ...priceLines);
  } else {
    lines.push('', '💰 Prix : à confirmer sur place');
  }

  if (spot.community?.happyHourActive) {
    const promo = spot.community.happyHourPromo || 'Action Bière en cours';
    const until = spot.community.happyHourUntil
      ? ` (jusqu’à ${spot.community.happyHourUntil})`
      : '';
    lines.push(`🔥 *Action Bière :* ${promo}${until}`);
  }

  const conditions: string[] = [];
  if (spot.community?.isIceCold) conditions.push('❄️ Bière glacée');
  if (spot.community?.hasGenerator) conditions.push('⚡ Groupe SNEL OK');
  if (conditions.length > 0) {
    lines.push(conditions.join(' · '));
  }

  lines.push('', 'On se retrouve là-bas ? 🍻');
  return lines.join('\n');
}

/**
 * Construit une URL HTTPS wa.me sécurisée pour un partage WhatsApp en un clic.
 */
export function buildWhatsAppShareUrl(spot: BarSpot): string {
  const message = buildWhatsAppSpotMessage(spot);
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  return isSafeExternalHttpsUrl(url) ? url : 'https://wa.me/';
}
