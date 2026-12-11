import { BeerBrandId, BeerCatalogItem, CommuneInfo, PaymentMethod } from '../types/kinbiere';

export const KINSHASA_DEFAULT_CENTER = {
  lat: -4.3317,
  lng: 15.3139,
};

export const BRALIMA_FLAGSHIP_IDS: BeerBrandId[] = ['primus72', 'turboking', 'mutzig'];
export const BRACONGO_FLAGSHIP_IDS: BeerBrandId[] = [
  'skol',
  'nkoyi',
  'castel',
  'beaufort',
  'doppel',
];

export const BEER_CATALOG: BeerCatalogItem[] = [
  // Bracongo (Brasseries du Congo - Kinshasa)
  { id: 'skol', name: 'Skol', format: '65 cl', brewery: 'Bracongo' },
  { id: 'nkoyi', name: 'Nkoyi Blonde', format: '65 cl', brewery: 'Bracongo' },
  { id: 'nkoyi_rousse', name: 'Nkoyi Rousse', format: '65 cl', brewery: 'Bracongo' },
  { id: 'castel', name: 'Castel Beer', format: '65 cl', brewery: 'Bracongo' },
  { id: 'beaufort', name: 'Beaufort Lager', format: '50 cl', brewery: 'Bracongo' },
  { id: 'doppel', name: 'Doppel Munich', format: '50 cl', brewery: 'Bracongo' },
  { id: 'export33', name: '33 Export', format: '65 cl', brewery: 'Bracongo' },
  { id: 'guinness', name: 'Guinness', format: '65 cl', brewery: 'Bracongo' },

  // Bralima (Heineken - RDC)
  { id: 'primus72', name: 'Primus', format: '72 cl', brewery: 'Bralima' },
  { id: 'turboking', name: 'Turbo King', format: '65 cl', brewery: 'Bralima' },
  { id: 'mutzig', name: 'Mutzig', format: '65 cl', brewery: 'Bralima' },
  { id: 'heineken', name: 'Heineken', format: '33 cl', brewery: 'Bralima' },

  // Brasimba (Groupe Castel - Lubumbashi / RDC)
  { id: 'simba', name: 'Simba', format: '72 cl', brewery: 'Brasimba' },
  { id: 'tembo', name: 'Tembo', format: '72 cl', brewery: 'Brasimba' },
];

export const KINSHASA_COMMUNES: CommuneInfo[] = [
  {
    id: 'bandalungwa',
    name: 'Bandalungwa',
    subtitle: 'Terrasses & ambiance',
    center: { lat: -4.3422, lng: 15.2846 },
    radiusMeters: 2400,
  },
  {
    id: 'matonge',
    name: 'Kalamu / Matonge',
    subtitle: 'Ngandas & musique live',
    center: { lat: -4.3408, lng: 15.3135 },
    radiusMeters: 2200,
  },
  {
    id: 'limete',
    name: 'Limete',
    subtitle: 'Dépôts & avenues',
    center: { lat: -4.3536, lng: 15.3358 },
    radiusMeters: 2800,
  },
  {
    id: 'gombe',
    name: 'Gombe',
    subtitle: 'Lounges & hôtels',
    center: { lat: -4.3065, lng: 15.3025 },
    radiusMeters: 2600,
  },
  {
    id: 'ngaliema',
    name: 'Ngaliema',
    subtitle: 'Ma Campagne & Kintambo',
    center: { lat: -4.3375, lng: 15.2575 },
    radiusMeters: 3000,
  },
  {
    id: 'kintambo',
    name: 'Kintambo',
    subtitle: 'Magasin & terrasses',
    center: { lat: -4.3168, lng: 15.2742 },
    radiusMeters: 2000,
  },
];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash CDF',
  mpesa: 'M-Pesa',
  airtel: 'Airtel Money',
  orange: 'Orange Money',
};

export function getContributorBadge(points: number): string {
  if (points >= 300) return 'Roi du Nganda';
  if (points >= 150) return 'Chasseur de Prix';
  if (points >= 50) return 'Éclaireur Kin';
  return 'Nouveau Membre';
}

export function formatCdf(amount: number): string {
  return `${new Intl.NumberFormat('fr-CD').format(Math.round(amount))} CDF`;
}

export function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters?: number): string {
  if (meters == null || !Number.isFinite(meters)) return 'Kinshasa';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function inferNearestCommune(lat: number, lng: number): Exclude<CommuneInfo['id'], never> {
  let nearest = KINSHASA_COMMUNES[0];
  let bestDist = Infinity;
  for (const c of KINSHASA_COMMUNES) {
    const d = haversineDistanceMeters({ lat, lng }, c.center);
    if (d < bestDist) {
      bestDist = d;
      nearest = c;
    }
  }
  return nearest.id;
}
