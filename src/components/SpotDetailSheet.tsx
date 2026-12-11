import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  MapPin,
  MessageCircle,
  Navigation,
  Snowflake,
  Zap,
} from 'lucide-react';
import {
  BEER_CATALOG,
  formatCdf,
  formatDistance,
  KINSHASA_COMMUNES,
  PAYMENT_LABELS,
} from '../data/kinshasaCatalog';
import { isSafeExternalHttpsUrl, priceReportSchema } from '../schemas/spotSchema';
import { buildWhatsAppShareUrl, buildWhatsAppSpotMessage } from '../utils/whatsappShare';
import {
  AmbianceType,
  BarSpot,
  BeerBrandId,
  PaymentMethod,
  SpotCommunityData,
} from '../types/kinbiere';

const FALLBACK_TERRACE_IMG = '/src/assets/images/kinshasa_terrace_evening_1796755310698.jpg';
const FALLBACK_BOTTLE_IMG = '/src/assets/images/ice_cold_lager_glass_1796755311506.jpg';

const AMBIANCE_LABELS: Record<AmbianceType, string> = {
  calme: 'Calme',
  animee: 'Terrasse animée',
  live_dj: 'Musique live / DJ',
};

interface SpotDetailSheetProps {
  spot: BarSpot | null;
  isFavorite: boolean;
  fetchPlacePhoto: (
    placeId: string
  ) => Promise<{ photoUri?: string; attribution?: string }>;
  onClose: () => void;
  onSaveCommunityReport: (data: SpotCommunityData) => void;
  onToggleFavorite: (spotId: string) => void;
  onRouteTo: (spot: BarSpot) => void;
}

export const SpotDetailSheet: React.FC<SpotDetailSheetProps> = ({
  spot,
  isFavorite,
  fetchPlacePhoto,
  onClose,
  onSaveCommunityReport,
  onToggleFavorite,
  onRouteTo,
}) => {
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [photoAttr, setPhotoAttr] = useState<string | undefined>(undefined);
  const [imgFailed, setImgFailed] = useState(false);

  const [prices, setPrices] = useState<Partial<Record<BeerBrandId, string>>>({});
  const [isIceCold, setIsIceCold] = useState(true);
  const [hasGenerator, setHasGenerator] = useState(true);
  const [ambiance, setAmbiance] = useState<AmbianceType>('animee');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['cash', 'mpesa']);
  const [landmark, setLandmark] = useState('');
  const [happyHourActive, setHappyHourActive] = useState(false);
  const [happyHourPromo, setHappyHourPromo] = useState('');
  const [happyHourUntil, setHappyHourUntil] = useState('20:00');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [formBreweryFilter, setFormBreweryFilter] = useState<'all' | 'Bracongo' | 'Bralima' | 'Brasimba'>('all');

  useEffect(() => {
    if (!spot) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    setImgFailed(false);
    setPhotoUri(spot.photoUri);
    setPhotoAttr(spot.photoAttribution);
    setFormError(null);
    setSavedSuccess(false);

    const existing = spot.community;
    const priceStrings: Partial<Record<BeerBrandId, string>> = {};
    if (existing?.prices) {
      for (const item of BEER_CATALOG) {
        const val = existing.prices[item.id];
        if (typeof val === 'number') {
          priceStrings[item.id] = String(val);
        }
      }
    }
    setPrices(priceStrings);
    setIsIceCold(existing?.isIceCold ?? true);
    setHasGenerator(existing?.hasGenerator ?? true);
    setAmbiance(existing?.ambiance ?? 'animee');
    setPaymentMethods(existing?.paymentMethods ?? ['cash', 'mpesa']);
    setLandmark(existing?.landmark ?? '');
    setHappyHourActive(existing?.happyHourActive ?? false);
    setHappyHourPromo(existing?.happyHourPromo ?? '');
    setHappyHourUntil(existing?.happyHourUntil ?? '20:00');

    let cancelled = false;
    if (spot.source === 'google_places' && !spot.photoUri) {
      void fetchPlacePhoto(spot.id).then((res) => {
        if (!cancelled && res.photoUri) {
          setPhotoUri(res.photoUri);
          setPhotoAttr(res.attribution);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [spot, fetchPlacePhoto]);

  useEffect(() => {
    if (!spot) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spot, onClose]);

  const currentObservedPrices = useMemo(() => {
    if (!spot?.community?.prices) return [];
    const entries: { id: BeerBrandId; name: string; format: string; brewery: string; price: number }[] = [];
    for (const item of BEER_CATALOG) {
      const val = spot.community.prices[item.id];
      if (typeof val === 'number') {
        entries.push({
          id: item.id,
          name: item.name,
          format: item.format,
          brewery: item.brewery,
          price: val,
        });
      }
    }
    return entries.sort((a, b) => a.price - b.price);
  }, [spot]);

  if (!spot) return null;

  const communeName =
    KINSHASA_COMMUNES.find((c) => c.id === spot.commune)?.name ?? 'Kinshasa';

  const whatsappUrl = buildWhatsAppShareUrl(spot);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppSpotMessage(spot));
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const togglePayment = (method: PaymentMethod) => {
    setPaymentMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedPrices: Partial<Record<BeerBrandId, number>> = {};
    for (const item of BEER_CATALOG) {
      const raw = prices[item.id]?.trim();
      if (raw) {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          setFormError(`Prix invalide pour ${item.name}`);
          return;
        }
        parsedPrices[item.id] = Math.round(num);
      }
    }

    const validation = priceReportSchema.safeParse({
      placeId: spot.id,
      commune: spot.commune,
      prices: parsedPrices,
      isIceCold,
      hasGenerator,
      ambiance,
      paymentMethods,
      landmark,
      happyHourActive,
      happyHourPromo,
      happyHourUntil: happyHourActive ? happyHourUntil : '',
    });

    if (!validation.success) {
      setFormError(validation.error.issues[0]?.message ?? 'Vérifiez les champs saisis.');
      return;
    }

    const updated: SpotCommunityData = {
      placeId: spot.id,
      commune: spot.commune,
      prices: validation.data.prices,
      isIceCold: validation.data.isIceCold,
      hasGenerator: validation.data.hasGenerator,
      ambiance: validation.data.ambiance,
      paymentMethods: validation.data.paymentMethods,
      landmark: validation.data.landmark,
      happyHourActive: validation.data.happyHourActive,
      happyHourPromo: validation.data.happyHourPromo,
      happyHourUntil: validation.data.happyHourUntil,
      confirmations: (spot.community?.confirmations ?? 0) + 1,
      lastUpdatedAt: new Date().toISOString(),
    };

    onSaveCommunityReport(updated);
    setSavedSuccess(true);
  };

  const fallbackImg =
    spot.source === 'community' ? FALLBACK_BOTTLE_IMG : FALLBACK_TERRACE_IMG;
  const activeImgSrc = !imgFailed ? photoUri || fallbackImg : undefined;

  return (
    <section
      aria-labelledby="spot-detail-title"
      className="flex-1 bg-[#F8F7F4] min-h-[calc(100dvh-52px)] pb-10"
    >
      {/* Sticky Top Back Bar */}
      <div className="sticky top-[52px] z-30 bg-white/95 backdrop-blur-md border-b border-stone-200 px-4 lg:px-6 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Retour</span>
          </button>

          <div className="min-w-0 flex-1 text-center hidden sm:block">
            <div className="text-xs font-semibold text-stone-900 truncate">
              {spot.name}
            </div>
            <div className="text-[11px] text-stone-500 truncate">{communeName}</div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(spot.id)}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? 'Retirer des favoris' : 'Enregistrer en favori'}
              className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${
                isFavorite
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Page Content */}
      <div className="max-w-4xl mx-auto p-4 lg:p-6 space-y-5">
        {/* Hero Card */}
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs">
          <div className="relative h-48 sm:h-64 bg-stone-900">
            {activeImgSrc ? (
              <img
                src={activeImgSrc}
                alt={spot.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-stone-800 to-amber-900 flex items-center justify-center text-amber-100 text-base font-semibold">
                {spot.name}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

            <div className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-6 text-white">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-600 text-white text-[11px] font-semibold">
                  {communeName}
                </span>
                {typeof spot.distanceMeters === 'number' && (
                  <span className="px-2 py-0.5 rounded-lg bg-black/50 text-stone-100 text-[11px] font-mono tabular-nums">
                    {formatDistance(spot.distanceMeters)}
                  </span>
                )}
                {typeof spot.rating === 'number' && (
                  <span className="px-2 py-0.5 rounded-lg bg-black/50 text-amber-300 text-[11px] font-mono tabular-nums">
                    ★ {spot.rating.toFixed(1)}
                  </span>
                )}
                {typeof spot.isOpenNow === 'boolean' && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                      spot.isOpenNow
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-700 text-stone-200'
                    }`}
                  >
                    {spot.isOpenNow ? 'Ouvert' : 'Fermé'}
                  </span>
                )}
              </div>

              <h1
                id="spot-detail-title"
                className="font-display text-2xl sm:text-3xl font-bold leading-tight"
              >
                {spot.name}
              </h1>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-200">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>{spot.address}</span>
                </span>
                {photoAttr && <span className="opacity-80">· Photo : {photoAttr}</span>}
              </div>
            </div>
          </div>

          {/* Quick Actions & Key Info Bar */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onRouteTo(spot)}
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 cursor-pointer"
              >
                <Navigation className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Itinéraire sur la carte</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                aria-label={`Partager ${spot.name} sur WhatsApp`}
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Partager WhatsApp</span>
              </a>

              {isSafeExternalHttpsUrl(spot.googleMapsURI) && (
                <a
                  href={spot.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-medium"
                  aria-label="Ouvrir dans Google Maps"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Google Maps</span>
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="w-full min-h-[38px] px-3 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="text-emerald-700 font-semibold">
                    Message d’invitation copié (coordonnées, itinéraire et prix)
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                  <span>Copier coordonnées, itinéraire &amp; prix pour mes amis</span>
                </>
              )}
            </button>

            {/* Current Info & Observed Prices Summary */}
            <div className="pt-2 border-t border-stone-100 space-y-3">
              <h2 className="font-display text-sm font-bold text-stone-900">
                Informations &amp; Prix disponibles
              </h2>

              {spot.community?.happyHourActive && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 font-semibold min-w-0">
                    <Flame className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>
                      Action Bière : {spot.community.happyHourPromo || 'Promotion en cours'}
                    </span>
                  </div>
                  {spot.community.happyHourUntil && (
                    <span className="font-mono text-[11px] font-semibold text-emerald-800 shrink-0">
                      jusqu’à {spot.community.happyHourUntil}
                    </span>
                  )}
                </div>
              )}

              {spot.community ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1.5">
                    <div className="font-semibold text-stone-900">Conditions &amp; Ambiance</div>
                    <div className="flex flex-wrap gap-2 text-stone-700">
                      <span className="inline-flex items-center gap-1">
                        <Snowflake className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>{spot.community.isIceCold ? 'Bière bien glacée' : 'Température standard'}</span>
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        <span>{spot.community.hasGenerator ? 'Groupe SNEL OK' : 'Sans groupe'}</span>
                      </span>
                    </div>
                    <div className="text-stone-600">
                      Ambiance : <span className="font-medium text-stone-900">{AMBIANCE_LABELS[spot.community.ambiance]}</span>
                    </div>
                    <div className="text-stone-600">
                      Paiements :{' '}
                      <span className="font-medium text-stone-900">
                        {spot.community.paymentMethods.map((m) => PAYMENT_LABELS[m]).join(', ')}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1.5">
                    <div className="font-semibold text-stone-900">Repère &amp; Fiabilité</div>
                    <div className="text-stone-700">
                      {spot.community.landmark
                        ? spot.community.landmark
                        : 'Aucun repère local précisé pour le moment.'}
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {spot.community.confirmations} confirmation(s)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                  Aucun prix communautaire n’a encore été signalé pour ce spot. Complétez le formulaire ci-dessous pour gagner +15 pts !
                </div>
              )}

              {currentObservedPrices.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {currentObservedPrices.map((item, idx) => {
                    const isCheapest = idx === 0;
                    const isMostExpensive =
                      idx === currentObservedPrices.length - 1 &&
                      currentObservedPrices.length > 1;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border px-3 py-2.5 ${
                          isCheapest
                            ? 'bg-blue-50 border-blue-200'
                            : isMostExpensive
                              ? 'bg-amber-100/90 border-amber-300'
                              : 'bg-white border-stone-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-xs font-semibold text-stone-900 truncate">
                            {item.name}
                          </div>
                          {isMostExpensive && (
                            <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded shrink-0">
                              Le plus cher
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {item.format} · {item.brewery}
                        </div>
                        <div
                          className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                            isCheapest
                              ? 'text-blue-700'
                              : isMostExpensive
                                ? 'text-amber-900'
                                : 'text-stone-900'
                          }`}
                        >
                          {formatCdf(item.price)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Editable Community Update Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-6 space-y-5 shadow-xs"
        >
          {/* Beer prices editor */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-stone-900">
                Mettre à jour les prix observés (CDF)
              </h2>
              <span className="text-xs text-stone-500">
                1 000 – 60 000 CDF
              </span>
            </div>

            {/* Onglets Brasserie pour filtrer rapidement */}
            <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'Toutes (14)' },
                  { id: 'Bracongo', label: 'Bracongo (8)' },
                  { id: 'Bralima', label: 'Bralima (4)' },
                  { id: 'Brasimba', label: 'Brasimba (2)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormBreweryFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    formBreweryFilter === tab.id
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BEER_CATALOG.filter(
                (b) => formBreweryFilter === 'all' || b.brewery === formBreweryFilter
              ).map((beer) => (
                <div
                  key={beer.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 px-3 py-2 bg-stone-50/70"
                >
                  <label htmlFor={`price-${beer.id}`} className="min-w-0">
                    <div className="text-xs font-semibold text-stone-900 truncate">
                      {beer.name}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {beer.format} · {beer.brewery}
                    </div>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      id={`price-${beer.id}`}
                      type="number"
                      inputMode="numeric"
                      min={1000}
                      max={60000}
                      step={500}
                      placeholder="Ex: 3500"
                      value={prices[beer.id] ?? ''}
                      onChange={(e) =>
                        setPrices((prev) => ({ ...prev, [beer.id]: e.target.value }))
                      }
                      className="w-24 min-h-[38px] px-2 py-1 text-right font-mono text-sm font-semibold bg-white border border-stone-200 rounded-lg text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <span className="text-[11px] font-mono text-stone-500">FC</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Local Kinshasa conditions */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-stone-900">
              Conditions sur place
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsIceCold(!isIceCold)}
                aria-pressed={isIceCold}
                className={`flex items-center gap-2 min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  isIceCold
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-stone-200 text-stone-600'
                }`}
              >
                <Snowflake className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Bière bien glacée</span>
              </button>

              <button
                type="button"
                onClick={() => setHasGenerator(!hasGenerator)}
                aria-pressed={hasGenerator}
                className={`flex items-center gap-2 min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  hasGenerator
                    ? 'bg-stone-900 border-stone-900 text-white'
                    : 'bg-white border-stone-200 text-stone-600'
                }`}
              >
                <Zap className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Groupe SNEL OK</span>
              </button>
            </div>

            {/* Ambiance */}
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'calme', label: 'Calme' },
                  { id: 'animee', label: 'Terrasse animée' },
                  { id: 'live_dj', label: 'Musique live / DJ' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAmbiance(item.id)}
                  className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    ambiance === item.id
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Payment methods */}
            <div className="flex flex-wrap gap-1.5">
              {(['cash', 'mpesa', 'airtel', 'orange'] as PaymentMethod[]).map((m) => {
                const active = paymentMethods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => togglePayment(m)}
                    aria-pressed={active}
                    className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-white border-stone-200 text-stone-600'
                    }`}
                  >
                    {PAYMENT_LABELS[m]}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Local landmark & Happy Hour */}
          <section className="space-y-3">
            <div>
              <label
                htmlFor="landmark-input"
                className="block text-xs font-semibold text-stone-800 mb-1"
              >
                Repère local (très utile à Kinshasa)
              </label>
              <input
                id="landmark-input"
                type="text"
                maxLength={140}
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Ex: En face de l’arrêt Moulaert, derrière la station..."
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-stone-200 rounded-xl bg-stone-50 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
                  <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span>Action Bière / Promotion en cours</span>
                </span>
                <button
                  type="button"
                  onClick={() => setHappyHourActive(!happyHourActive)}
                  aria-pressed={happyHourActive}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    happyHourActive
                      ? 'bg-amber-600 text-white'
                      : 'bg-white border border-amber-300 text-amber-900'
                  }`}
                >
                  {happyHourActive ? 'Action active' : 'Signaler'}
                </button>
              </div>

              {happyHourActive && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      '2 achetées = 1 offerte',
                      '3 achetées = 1 gratuite',
                      '-500 FC / bouteille',
                      'Seau glacé promo',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setHappyHourPromo(preset)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          happyHourPromo === preset
                            ? 'bg-amber-600 border-amber-700 text-white'
                            : 'bg-white border-amber-200 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={happyHourPromo}
                      onChange={(e) => setHappyHourPromo(e.target.value)}
                      placeholder="Ex: 2 Primus achetées = 1 offerte"
                      aria-label="Description de l’action bière"
                      className="sm:col-span-2 min-h-[42px] px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-xl text-stone-900"
                    />
                    <input
                      type="time"
                      value={happyHourUntil}
                      onChange={(e) => setHappyHourUntil(e.target.value)}
                      aria-label="Heure de fin de l’action bière"
                      className="min-h-[42px] px-3 py-1.5 text-xs font-mono bg-white border border-amber-200 rounded-xl text-stone-900"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {formError && (
            <div role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {formError}
            </div>
          )}

          {savedSuccess && (
            <div role="status" className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Merci ! Prix et infos mis à jour ({formatCdf(15).replace(' CDF', '')} pts gagnés).
              </span>
            </div>
          )}

          <div className="pt-1 pb-2 flex flex-col-reverse sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="sm:w-40 min-h-[48px] rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Retour</span>
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow-md shadow-amber-600/15 transition-colors cursor-pointer active:scale-[0.98]"
            >
              Valider et publier sur place (+15 pts)
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
