import React, { useEffect, useState } from 'react';
import { Crosshair, MapPin, X } from 'lucide-react';
import {
  BEER_CATALOG,
  inferNearestCommune,
  KINSHASA_COMMUNES,
  PAYMENT_LABELS,
} from '../data/kinshasaCatalog';
import { UserCoordinates } from '../hooks/useGeolocation';
import { newNgandaSpotSchema } from '../schemas/spotSchema';
import {
  AmbianceType,
  BeerBrandId,
  CommuneId,
  CustomNgandaSpot,
  PaymentMethod,
  SpotCommunityData,
} from '../types/kinbiere';

interface AddSpotModalProps {
  isOpen: boolean;
  activeCommune: CommuneId;
  userLocation: UserCoordinates | null;
  pickedCoords: { lat: number; lng: number } | null;
  defaultHappyHourActive?: boolean;
  onClose: () => void;
  onStartMapPick: () => void;
  onCreateSpot: (spot: CustomNgandaSpot, community: SpotCommunityData) => void;
}

export const AddSpotModal: React.FC<AddSpotModalProps> = ({
  isOpen,
  activeCommune,
  userLocation,
  pickedCoords,
  defaultHappyHourActive = false,
  onClose,
  onStartMapPick,
  onCreateSpot,
}) => {
  const defaultCommune: Exclude<CommuneId, 'all'> =
    activeCommune === 'all' ? 'bandalungwa' : activeCommune;

  const [name, setName] = useState('');
  const [commune, setCommune] = useState<Exclude<CommuneId, 'all'>>(defaultCommune);
  const [landmark, setLandmark] = useState('');
  const [primaryBrand, setPrimaryBrand] = useState<BeerBrandId>('primus72');
  const [primaryPrice, setPrimaryPrice] = useState('3500');
  const [isIceCold, setIsIceCold] = useState(true);
  const [hasGenerator, setHasGenerator] = useState(true);
  const [ambiance, setAmbiance] = useState<AmbianceType>('animee');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['cash', 'mpesa']);
  const [happyHourActive, setHappyHourActive] = useState(false);
  const [happyHourPromo, setHappyHourPromo] = useState('');
  const [useMyGps, setUseMyGps] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setHappyHourActive(defaultHappyHourActive);
    if (pickedCoords) {
      setCommune(inferNearestCommune(pickedCoords.lat, pickedCoords.lng));
      setUseMyGps(false);
    }
  }, [isOpen, pickedCoords, defaultHappyHourActive]);

  if (!isOpen) return null;

  const resolveCoordinates = (): { lat: number; lng: number } => {
    if (pickedCoords) return pickedCoords;
    if (useMyGps && userLocation && !userLocation.isOutsideKinshasa) {
      return { lat: userLocation.lat, lng: userLocation.lng };
    }
    const found =
      KINSHASA_COMMUNES.find((c) => c.id === commune) ?? KINSHASA_COMMUNES[0];
    // Slight deterministic offset if multiple spots created in same commune without pin-drop
    return {
      lat: found.center.lat,
      lng: found.center.lng,
    };
  };

  const togglePayment = (m: PaymentMethod) => {
    setPaymentMethods((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const coords = resolveCoordinates();

    const parsed = newNgandaSpotSchema.safeParse({
      name,
      commune,
      landmark,
      lat: coords.lat,
      lng: coords.lng,
      primaryBrand,
      primaryPrice: Number(primaryPrice),
      isIceCold,
      hasGenerator,
      ambiance,
      paymentMethods,
      happyHourActive,
      happyHourPromo,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Veuillez vérifier vos informations.');
      return;
    }

    const id = `nganda_${Date.now()}`;
    const spot: CustomNgandaSpot = {
      id,
      name: parsed.data.name,
      address: `${KINSHASA_COMMUNES.find((c) => c.id === parsed.data.commune)?.name ?? 'Kinshasa'}, Kinshasa`,
      commune: parsed.data.commune,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      createdAt: new Date().toISOString(),
    };

    const community: SpotCommunityData = {
      placeId: id,
      commune: parsed.data.commune,
      prices: {
        [parsed.data.primaryBrand]: parsed.data.primaryPrice,
      },
      isIceCold: parsed.data.isIceCold,
      hasGenerator: parsed.data.hasGenerator,
      ambiance: parsed.data.ambiance,
      paymentMethods: parsed.data.paymentMethods,
      landmark: parsed.data.landmark,
      happyHourActive: parsed.data.happyHourActive,
      happyHourPromo: parsed.data.happyHourPromo,
      happyHourUntil: parsed.data.happyHourActive ? '21:00' : '',
      confirmations: 1,
      lastUpdatedAt: new Date().toISOString(),
    };

    onCreateSpot(spot, community);
    setName('');
    setLandmark('');
    setHappyHourPromo('');
    setHappyHourActive(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-spot-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-4">
          <h2 id="add-spot-title" className="font-display text-lg font-bold text-stone-900">
            Ajouter un nganda ou dépôt-bar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label htmlFor="spot-name" className="block text-xs font-semibold text-stone-800 mb-1">
              Nom de la terrasse / dépôt
            </label>
            <input
              id="spot-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Terrasse Chez Maman Bijou"
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Location chooser */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-stone-800">
              Position géographique
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onStartMapPick}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  pickedCoords
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-stone-200 text-stone-800 hover:bg-stone-50'
                }`}
              >
                <MapPin className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span>{pickedCoords ? 'Repère posé sur carte' : 'Placer sur la carte'}</span>
              </button>

              <button
                type="button"
                disabled={!userLocation || userLocation.isOutsideKinshasa}
                onClick={() => setUseMyGps(!useMyGps)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  useMyGps
                    ? 'bg-blue-50 border-blue-300 text-blue-800'
                    : 'bg-white border-stone-200 text-stone-800 hover:bg-stone-50'
                }`}
              >
                <Crosshair className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>Ma position GPS</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="spot-commune" className="block text-xs font-semibold text-stone-800 mb-1">
                Commune
              </label>
              <select
                id="spot-commune"
                value={commune}
                onChange={(e) => setCommune(e.target.value as Exclude<CommuneId, 'all'>)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900"
              >
                {KINSHASA_COMMUNES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="spot-ambiance" className="block text-xs font-semibold text-stone-800 mb-1">
                Ambiance
              </label>
              <select
                id="spot-ambiance"
                value={ambiance}
                onChange={(e) => setAmbiance(e.target.value as AmbianceType)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900"
              >
                <option value="animee">Terrasse animée</option>
                <option value="calme">Calme</option>
                <option value="live_dj">Musique live / DJ</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="spot-landmark" className="block text-xs font-semibold text-stone-800 mb-1">
              Repère local précis
            </label>
            <input
              id="spot-landmark"
              type="text"
              required
              maxLength={140}
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Ex: Derrière le marché de Bandal, en face arrêt..."
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="spot-brand" className="block text-xs font-semibold text-stone-800 mb-1">
                Bière principale
              </label>
              <select
                id="spot-brand"
                value={primaryBrand}
                onChange={(e) => setPrimaryBrand(e.target.value as BeerBrandId)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900"
              >
                {BEER_CATALOG.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.format}) · {b.brewery}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="spot-price" className="block text-xs font-semibold text-stone-800 mb-1">
                Prix (CDF)
              </label>
              <input
                id="spot-price"
                type="number"
                required
                min={1000}
                max={60000}
                step={500}
                value={primaryPrice}
                onChange={(e) => setPrimaryPrice(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono font-semibold border border-stone-200 rounded-xl bg-stone-50 text-stone-900 tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIsIceCold(!isIceCold)}
              aria-pressed={isIceCold}
              className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                isIceCold
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-stone-200 text-stone-600'
              }`}
            >
              Bière glacée
            </button>
            <button
              type="button"
              onClick={() => setHasGenerator(!hasGenerator)}
              aria-pressed={hasGenerator}
              className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                hasGenerator
                  ? 'bg-stone-900 border-stone-900 text-white'
                  : 'bg-white border-stone-200 text-stone-600'
              }`}
            >
              Groupe SNEL OK
            </button>
            {(['cash', 'mpesa', 'airtel', 'orange'] as PaymentMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => togglePayment(m)}
                aria-pressed={paymentMethods.includes(m)}
                className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                  paymentMethods.includes(m)
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-stone-200 text-stone-600'
                }`}
              >
                {PAYMENT_LABELS[m]}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={happyHourActive}
                onChange={(e) => setHappyHourActive(e.target.checked)}
                className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
              />
              <span>Action Bière / Promo en cours</span>
            </label>
            {happyHourActive && (
              <input
                type="text"
                maxLength={120}
                value={happyHourPromo}
                onChange={(e) => setHappyHourPromo(e.target.value)}
                placeholder="Ex: 2 achetées = 1 offerte jusqu'à 20h"
                className="w-full min-h-[42px] px-3 py-2 text-xs border border-amber-200 rounded-xl bg-amber-50/60 text-stone-900"
              />
            )}
          </div>

          {error && (
            <div role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Publier ce spot (+50 pts)
          </button>
        </form>
      </div>
    </div>
  );
};
