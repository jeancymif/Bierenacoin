import React, { useMemo, useState } from 'react';
import {
  Award,
  Beer,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Flame,
  Handshake,
  Info,
  MapPin,
  Send,
  Share,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Star,
  Trash2,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  BEER_CATALOG,
  formatCdf,
  getContributorBadge,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AppTab, BarSpot, CommuneId, ContributorStats } from '../types/kinbiere';
import { CommunePriceChart } from './CommunePriceChart';

interface InfoPagesProps {
  activeTab: Extract<AppTab, 'stats' | 'download' | 'about' | 'best_spot' | 'partners'>;
  allSpots: BarSpot[];
  stats: ContributorStats;
  activeCommune: CommuneId;
  onSelectTab: (tab: AppTab) => void;
  onSelectCommune: (commune: CommuneId) => void;
  onOpenSpotDetail?: (spot: BarSpot) => void;
  onSelectBreweryFilter?: (brewery: 'Bracongo' | 'Bralima' | 'Brasimba' | 'mobile_money') => void;
}

interface PartnerRequestItem {
  id: string;
  orgName: string;
  category: 'Brasserie / Distributeur' | 'Bar / Nganda / Lounge' | 'Sponsor Événement' | 'Paiement Mobile';
  commune: string;
  contact: string;
  message: string;
  createdAt: string;
}

const PARTNER_REQUESTS_KEY = 'kinbiere_partner_requests_v1';

function loadPartnerRequests(): PartnerRequestItem[] {
  try {
    const raw = window.localStorage.getItem(PARTNER_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PartnerRequestItem[]) : [];
  } catch {
    return [];
  }
}

export const InfoPages: React.FC<InfoPagesProps> = ({
  activeTab,
  allSpots,
  stats,
  activeCommune,
  onSelectTab,
  onSelectCommune,
  onOpenSpotDetail,
  onSelectBreweryFilter,
}) => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // États interactifs pour "Meilleur endroit"
  const [bestSpotFilter, setBestSpotFilter] = useState<'all' | 'priced' | 'ice_cold' | 'generator' | 'happy_hour'>('all');

  // États interactifs pour "Partenaires & Sponsors"
  const [partnerCategoryTab, setPartnerCategoryTab] = useState<'all' | 'breweries' | 'services' | 'apply'>('all');
  const [expandedBrewery, setExpandedBrewery] = useState<'Bracongo' | 'Bralima' | 'Brasimba' | null>('Bracongo');
  const [partnerRequests, setPartnerRequests] = useState<PartnerRequestItem[]>(() => loadPartnerRequests());
  const [orgName, setOrgName] = useState('');
  const [partnerCat, setPartnerCat] = useState<PartnerRequestItem['category']>('Bar / Nganda / Lounge');
  const [partnerCommune, setPartnerCommune] = useState('bandalungwa');
  const [partnerContact, setPartnerContact] = useState('');
  const [partnerMessage, setPartnerMessage] = useState('');
  const [partnerFormError, setPartnerFormError] = useState<string | null>(null);
  const [partnerFormSuccess, setPartnerFormSuccess] = useState(false);

  const metrics = useMemo(() => {
    let happyHours = 0;
    let iceCold = 0;
    let generatorOk = 0;
    let totalReports = 0;

    for (const spot of allSpots) {
      if (spot.community?.happyHourActive) happyHours++;
      if (spot.community?.isIceCold) iceCold++;
      if (spot.community?.hasGenerator) generatorOk++;
      if (spot.community?.confirmations) totalReports += spot.community.confirmations;
    }

    return {
      totalSpots: allSpots.length,
      happyHours,
      iceCold,
      generatorOk,
      totalReports,
    };
  }, [allSpots]);

  const brandAverages = useMemo(() => {
    return BEER_CATALOG.map((beer) => {
      const prices: number[] = [];
      for (const spot of allSpots) {
        const val = spot.community?.prices?.[beer.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          prices.push(val);
        }
      }
      if (prices.length === 0) {
        return { beer, avg: null, min: null, count: 0 };
      }
      const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
      const min = Math.min(...prices);
      return { beer, avg, min, count: prices.length };
    });
  }, [allSpots]);

  const badge = getContributorBadge(stats.points);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-stone-200/70 rounded-xl overflow-x-auto">
        {(
          [
            { id: 'stats', label: 'Stats' },
            { id: 'best_spot', label: 'Meilleur endroit' },
            { id: 'partners', label: 'Partenaires' },
            { id: 'download', label: 'App' },
            { id: 'about', label: 'À propos' },
          ] as const
        ).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* PAGE 1: STATISTIQUES */}
      {activeTab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
              <div className="text-xs text-stone-500">Spots suivis</div>
              <div className="mt-1 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {metrics.totalSpots}
              </div>
              <div className="mt-1 text-[11px] text-stone-500">
                {metrics.totalReports} validation(s)
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
              <div className="flex items-center gap-1 text-xs text-amber-800">
                <Flame className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Actions Bière actives</span>
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
                {metrics.happyHours}
              </div>
              <div className="mt-1 text-[11px] text-stone-500">En direct à Kinshasa</div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
              <div className="flex items-center gap-1 text-xs text-emerald-800">
                <Snowflake className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Bière bien glacée</span>
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {metrics.iceCold}
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] text-stone-500">
                <Zap className="w-3 h-3 text-amber-600" aria-hidden="true" />
                <span>{metrics.generatorOk} avec groupe SNEL</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
              <div className="flex items-center gap-1 text-xs text-stone-600">
                <Award className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>Votre score</span>
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {stats.points} pts
              </div>
              <div className="mt-1 text-[11px] text-stone-600 font-medium">{badge}</div>
            </div>
          </div>

          <CommunePriceChart
            spots={allSpots}
            selectedBrand="all"
            bralimaFlagshipOnly={false}
            activeCommune={activeCommune}
            onSelectCommune={(c) => {
              onSelectCommune(c);
              onSelectTab('prices');
            }}
          />

          <section className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold text-stone-900">
                Moyennes relevées par marque (CDF)
              </h3>
              <p className="text-xs text-stone-500">
                Calculées sur les prix vérifiés par les utilisateurs
              </p>
            </div>

            <div className="divide-y divide-stone-100">
              {brandAverages.map(({ beer, avg, min, count }) => (
                <div
                  key={beer.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-stone-900 truncate">
                      {beer.name} {beer.format}
                    </div>
                    <div className="text-[11px] text-stone-500">{beer.brewery}</div>
                  </div>
                  {avg !== null && min !== null ? (
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-stone-900 tabular-nums">
                        {formatCdf(avg)}
                      </div>
                      <div className="font-mono text-[11px] text-emerald-700 tabular-nums">
                        Min {formatCdf(min)} · {count} relevé(s)
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-stone-400">Pas encore relevé</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* PAGE 2: TELECHARGER L'APP */}
      {activeTab === 'download' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
            <div className="relative h-40 bg-stone-900">
              <img
                src="/src/assets/images/kinshasa_terrace_evening_1796755310698.jpg"
                alt="Terrasse à Kinshasa le soir"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <h2 className="font-display text-lg font-bold">
                  Installer BièreNaCoin sur votre téléphone
                </h2>
                <p className="text-xs text-stone-200 mt-0.5">
                  Application PWA ultra-légère · Fonctionne même sans mégas dans la rue
                </p>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {isInstalled ? (
                <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>BièreNaCoin est déjà installée sur votre appareil.</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[48px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Installer BièreNaCoin maintenant</span>
                </button>
              ) : isIOS ? (
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2 text-xs text-stone-700">
                  <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                    <Share className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>Installation sur iPhone / iPad (Safari)</span>
                  </div>
                  <p>1. Touchez le bouton Partager en bas de votre écran Safari.</p>
                  <p>2. Faites défiler et choisissez « Sur l’écran d’accueil ».</p>
                  <p>3. Validez en haut à droite pour lancer BièreNaCoin comme une app native.</p>
                </div>
              ) : (
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3.5 space-y-2 text-xs text-stone-700">
                  <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>Installation rapide sur Android (Chrome)</span>
                  </div>
                  <p>1. Ouvrez le menu (⋮) en haut à droite de Chrome.</p>
                  <p>2. Sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-xl border border-stone-200 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900">
                    <WifiOff className="w-4 h-4 text-amber-600" aria-hidden="true" />
                    <span>Mode hors-ligne actif</span>
                  </div>
                  <p className="text-[11px] text-stone-600">
                    Statut actuel : {isOnline ? 'Connecté (cache synchronisé)' : 'Hors-ligne (données locales)'}
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900">
                    <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>Économie de data</span>
                  </div>
                  <p className="text-[11px] text-stone-600">
                    Les quartiers consultés et vos favoris restent disponibles sans connexion.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAGE: MEILLEUR ENDROIT */}
      {activeTab === 'best_spot' && (() => {
        const communeScopedSpots = allSpots.filter((spot) => {
          if (activeCommune !== 'all' && spot.commune !== activeCommune) return false;
          if (bestSpotFilter === 'priced') {
            return Object.keys(spot.community?.prices ?? {}).length > 0;
          }
          if (bestSpotFilter === 'ice_cold') {
            return Boolean(spot.community?.isIceCold);
          }
          if (bestSpotFilter === 'generator') {
            return Boolean(spot.community?.hasGenerator);
          }
          if (bestSpotFilter === 'happy_hour') {
            return Boolean(spot.community?.happyHourActive);
          }
          return true;
        });

        const rankedSpots = communeScopedSpots
          .map((spot) => {
            const prices = Object.values(spot.community?.prices ?? {}).filter(
              (v): v is number => typeof v === 'number' && Number.isFinite(v)
            );
            const minP = prices.length > 0 ? Math.min(...prices) : 0;
            const hasPrices = minP > 0;
            const confirmations = spot.community?.confirmations ?? 0;
            const googleScore = (spot.rating ?? 0) * 18 + Math.min(spot.userRatingCount ?? 0, 200) * 0.12;
            const communityScore =
              (hasPrices ? 120 + 100000 / minP : 0) +
              confirmations * 15 +
              (spot.community?.isIceCold ? 25 : 0) +
              (spot.community?.hasGenerator ? 15 : 0) +
              (spot.community?.happyHourActive ? 20 : 0);

            return {
              spot,
              minP,
              hasPrices,
              score: communityScore + googleScore,
            };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 12);

        return (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-600">
                  <Award className="w-5 h-5" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    Top Terrasses &amp; Ngandas
                  </span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                  {rankedSpots.length} classé(s)
                </span>
              </div>

              <h2 className="font-display text-lg font-bold text-stone-900">
                Le Meilleur Endroit à Kinshasa 🍻
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Classement en direct combinant les prix en CDF validés, la fraîcheur (bière glacée), le groupe SNEL, les Actions Bière et les avis Google Maps. Touchez un établissement pour ouvrir sa fiche complète.
              </p>

              {/* Sélecteur rapide de commune */}
              <div className="pt-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => onSelectCommune('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                    activeCommune === 'all'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  Tout Kinshasa
                </button>
                {KINSHASA_COMMUNES.map((c) => {
                  const isSelected = activeCommune === c.id;
                  const shortName = c.id === 'matonge' ? 'Matonge' : c.name;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCommune(c.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {shortName}
                    </button>
                  );
                })}
              </div>

              {/* Critères rapides */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Tous les critères' },
                    { id: 'priced', label: 'Prix vérifiés' },
                    { id: 'ice_cold', label: '❄️ Bière glacée' },
                    { id: 'generator', label: '⚡ Groupe SNEL' },
                    { id: 'happy_hour', label: '🔥 Action Bière' },
                  ] as const
                ).map((crit) => (
                  <button
                    key={crit.id}
                    type="button"
                    onClick={() => setBestSpotFilter(crit.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                      bestSpotFilter === crit.id
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {crit.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {rankedSpots.map(({ spot, minP, hasPrices }, index) => {
                const isTop1 = index === 0;
                const isTop2 = index === 1;
                const isTop3 = index === 2;
                const communeLabel =
                  KINSHASA_COMMUNES.find((c) => c.id === spot.commune)?.name ?? spot.commune;

                return (
                  <div
                    key={spot.id}
                    className={`bg-white rounded-2xl border p-4 transition-all shadow-xs hover:shadow-md ${
                      isTop1
                        ? 'border-amber-400 bg-gradient-to-r from-amber-50/60 to-white'
                        : isTop2
                          ? 'border-stone-300'
                          : isTop3
                            ? 'border-amber-200'
                            : 'border-stone-200'
                    }`}
                  >
                    <div
                      onClick={() => {
                        if (onOpenSpotDetail) {
                          onOpenSpotDetail(spot);
                        } else {
                          onSelectTab('map');
                        }
                      }}
                      className="flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl font-display font-bold text-sm flex items-center justify-center shrink-0 shadow-xs ${
                            isTop1
                              ? 'bg-amber-500 text-white'
                              : isTop2
                                ? 'bg-stone-700 text-white'
                                : isTop3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          #{index + 1}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-stone-900 truncate">
                              {spot.name}
                            </span>
                            {isTop1 && (
                              <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0">
                                🥇 N°1
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500 truncate">
                            {communeLabel} · {spot.community?.landmark || spot.address}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                            {typeof spot.rating === 'number' && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                {spot.rating.toFixed(1)}
                                {spot.userRatingCount ? ` (${spot.userRatingCount})` : ''}
                              </span>
                            )}
                            {spot.community?.isIceCold && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                                <Snowflake className="w-3 h-3" /> Glacée
                              </span>
                            )}
                            {spot.community?.hasGenerator && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium">
                                <Zap className="w-3 h-3" /> SNEL
                              </span>
                            )}
                            {spot.community?.happyHourActive && (
                              <span className="inline-flex items-center gap-0.5 text-orange-700 font-semibold">
                                <Flame className="w-3 h-3" /> Action
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        {hasPrices ? (
                          <div className="font-mono text-sm font-bold text-amber-700 tabular-nums">
                            Dès {formatCdf(minP)}
                          </div>
                        ) : (
                          <span className="inline-block text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                            Signaler prix
                          </span>
                        )}
                        <div className="text-[11px] font-semibold text-stone-500">
                          {spot.community?.confirmations
                            ? `${spot.community.confirmations} vote(s)`
                            : 'Google Maps'}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenSpotDetail) {
                            onOpenSpotDetail(spot);
                          } else {
                            onSelectTab('map');
                          }
                        }}
                        className="text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>Voir prix &amp; noter ce spot</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTab('map')}
                        className="text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Carte</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {rankedSpots.length === 0 && (
                <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center space-y-3">
                  <p className="text-xs text-stone-600">
                    Aucun établissement ne correspond à ce filtre pour le moment.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setBestSpotFilter('all');
                      onSelectCommune('all');
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Afficher tous les endroits de Kinshasa
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* PAGE: PARTENAIRES & SPONSORS */}
      {activeTab === 'partners' && (() => {
        const breweriesData: {
          id: 'Bracongo' | 'Bralima' | 'Brasimba';
          initials: string;
          title: string;
          subtitle: string;
          colorBg: string;
          colorText: string;
          badgeClass: string;
          description: string;
        }[] = [
          {
            id: 'Bracongo',
            initials: 'BC',
            title: 'Bracongo SA',
            subtitle: 'Brasseries du Congo · Kinshasa',
            colorBg: 'bg-blue-50',
            colorText: 'text-blue-700',
            badgeClass: 'bg-blue-100 text-blue-900 border-blue-200',
            description:
              'Partenaire officiel distribuant Skol, Nkoyi Blonde, Nkoyi Rousse, Castel Beer, Beaufort Lager, Doppel Munich, 33 Export et Guinness à travers Kinshasa.',
          },
          {
            id: 'Bralima',
            initials: 'BL',
            title: 'Bralima / Heineken',
            subtitle: 'Brasseries, Limonaderies et Malteries',
            colorBg: 'bg-amber-50',
            colorText: 'text-amber-700',
            badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
            description:
              'Partenaire brassicole majeur avec Primus 72 cl, Turbo King, Mutzig et Heineken. Suivi temps réel des Actions Bière et dépôts partenaires.',
          },
          {
            id: 'Brasimba',
            initials: 'BS',
            title: 'Brasimba (Groupe Castel)',
            subtitle: 'Gammes Simba & Tembo',
            colorBg: 'bg-emerald-50',
            colorText: 'text-emerald-700',
            badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
            description:
              'Diffuseur des marques emblématiques Simba 72 cl et Tembo 72 cl dans les lounges, hôtels et terrasses spécialisées de Kinshasa.',
          },
        ];

        const mobileMoneySpotsCount = allSpots.filter((s) =>
          (s.community?.paymentMethods ?? []).some((m) => m !== 'cash')
        ).length;

        const handlePartnerSubmit = (e: React.FormEvent) => {
          e.preventDefault();
          setPartnerFormError(null);
          setPartnerFormSuccess(false);

          const cleanOrg = orgName.trim();
          const cleanContact = partnerContact.trim();
          const cleanMsg = partnerMessage.trim();

          if (cleanOrg.length < 2) {
            setPartnerFormError('Veuillez saisir le nom de votre bar, marque ou organisation.');
            return;
          }
          if (cleanContact.length < 6) {
            setPartnerFormError('Veuillez indiquer un numéro WhatsApp ou email de contact valide.');
            return;
          }

          const newItem: PartnerRequestItem = {
            id: `pr_${Date.now()}`,
            orgName: cleanOrg.slice(0, 80),
            category: partnerCat,
            commune: partnerCommune,
            contact: cleanContact.slice(0, 80),
            message: cleanMsg.slice(0, 300),
            createdAt: new Date().toISOString(),
          };

          const updated = [newItem, ...partnerRequests].slice(0, 15);
          setPartnerRequests(updated);
          try {
            window.localStorage.setItem(PARTNER_REQUESTS_KEY, JSON.stringify(updated));
          } catch {
            // Storage quota ignore
          }
          setOrgName('');
          setPartnerContact('');
          setPartnerMessage('');
          setPartnerFormSuccess(true);
        };

        const handleDeletePartnerRequest = (id: string) => {
          const updated = partnerRequests.filter((item) => item.id !== id);
          setPartnerRequests(updated);
          try {
            window.localStorage.setItem(PARTNER_REQUESTS_KEY, JSON.stringify(updated));
          } catch {
            // Storage quota ignore
          }
        };

        return (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-blue-600">
                <Handshake className="w-5 h-5" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider">Réseau Officiel Kinshasa</span>
              </div>
              <h2 className="font-display text-lg font-bold text-stone-900">
                Partenaires &amp; Sponsors BièreNaCoin
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Consultez les gammes et prix moyens en direct par brasserie partenaire, filtrez les points acceptant Mobile Money ou soumettez une demande de partenariat / sponsoring.
              </p>

              {/* Onglets catégories */}
              <div className="pt-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Tous' },
                    { id: 'breweries', label: 'Brasseries (3)' },
                    { id: 'services', label: 'Paiements & Réseau' },
                    { id: 'apply', label: 'Devenir Sponsor' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPartnerCategoryTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                      partnerCategoryTab === t.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Section Brasseries partenaires avec prix en direct */}
            {(partnerCategoryTab === 'all' || partnerCategoryTab === 'breweries') && (
              <div className="space-y-3">
                {breweriesData.map((brewery) => {
                  const beers = BEER_CATALOG.filter((b) => b.brewery === brewery.id);
                  const livePrices: number[] = [];
                  let spotsCount = 0;

                  for (const spot of allSpots) {
                    const spotPrices = spot.community?.prices;
                    if (!spotPrices) continue;
                    let servesBrewery = false;
                    for (const beer of beers) {
                      const val = spotPrices[beer.id];
                      if (typeof val === 'number' && Number.isFinite(val)) {
                        livePrices.push(val);
                        servesBrewery = true;
                      }
                    }
                    if (servesBrewery) spotsCount++;
                  }

                  const minBreweryPrice = livePrices.length > 0 ? Math.min(...livePrices) : null;
                  const isExpanded = expandedBrewery === brewery.id;

                  return (
                    <div
                      key={brewery.id}
                      className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl ${brewery.colorBg} ${brewery.colorText} flex items-center justify-center font-display font-bold text-sm shrink-0`}
                          >
                            {brewery.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-display text-sm font-bold text-stone-900">
                                {brewery.title}
                              </h3>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${brewery.badgeClass}`}
                              >
                                {beers.length} marques
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-500">{brewery.subtitle}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBrewery(isExpanded ? null : brewery.id)
                          }
                          aria-label={isExpanded ? 'Masquer le détail' : 'Afficher le détail'}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer shrink-0"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <p className="text-xs text-stone-600 leading-relaxed">{brewery.description}</p>

                      {/* Statistiques en direct de la brasserie */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="px-2 py-1 rounded-lg bg-stone-100 text-stone-800 font-semibold">
                            {spotsCount} spot(s) relevé(s)
                          </span>
                          {minBreweryPrice !== null && (
                            <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold tabular-nums">
                              Dès {formatCdf(minBreweryPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectBreweryFilter) {
                              onSelectBreweryFilter(brewery.id);
                            } else {
                              onSelectTab('prices');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Beer className="w-3.5 h-3.5 text-amber-400" />
                          <span>Voir les prix &amp; bars</span>
                          <ExternalLink className="w-3 h-3 opacity-75" />
                        </button>
                      </div>

                      {/* Liste détaillée des bières de la brasserie avec min CDF en direct */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {beers.map((b) => {
                            const itemPrices: number[] = [];
                            for (const s of allSpots) {
                              const p = s.community?.prices?.[b.id];
                              if (typeof p === 'number' && Number.isFinite(p)) {
                                itemPrices.push(p);
                              }
                            }
                            const minB = itemPrices.length > 0 ? Math.min(...itemPrices) : null;
                            return (
                              <div
                                key={b.id}
                                className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-stone-900 truncate">{b.name}</div>
                                  <div className="text-[11px] text-stone-500">{b.format}</div>
                                </div>
                                <div className="font-mono font-bold text-amber-700 shrink-0 tabular-nums">
                                  {minB !== null ? formatCdf(minB) : '— CDF'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Section Paiements Mobile Money & Sponsors locaux */}
            {(partnerCategoryTab === 'all' || partnerCategoryTab === 'services') && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center font-display font-bold text-sm shrink-0">
                      MP
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-stone-900">
                        Réseau Mobile Money RDC
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        M-Pesa · Airtel Money · Orange Money
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 text-[11px] font-semibold">
                    {mobileMoneySpotsCount} spot(s) actifs
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Commandez vos casiers et réglez directement par téléphone sans monnaie dans les terrasses partenaires à Kinshasa.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectBreweryFilter) {
                      onSelectBreweryFilter('mobile_money');
                    } else {
                      onSelectTab('prices');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Filtrer les bars acceptant Mobile Money</span>
                </button>
              </div>
            )}

            {/* Section Formulaire interactif Devenir Partenaire / Sponsor */}
            {(partnerCategoryTab === 'all' || partnerCategoryTab === 'apply') && (
              <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-xs">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold text-stone-900">
                    Devenir Partenaire ou Sponsor BièreNaCoin
                  </h3>
                  <p className="text-xs text-stone-600">
                    Vous gérez une terrasse, un dépôt-bar, un événement ou une marque à Kinshasa ? Enregistrez votre demande de partenariat ou sponsorisation.
                  </p>
                </div>

                {partnerFormError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700"
                  >
                    {partnerFormError}
                  </div>
                )}

                {partnerFormSuccess && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs text-emerald-800 flex items-center gap-2 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Votre demande de partenariat a bien été enregistrée ! Notre équipe Kinshasa vous contactera rapidement.
                    </span>
                  </div>
                )}

                <form onSubmit={handlePartnerSubmit} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="partner-org" className="block text-xs font-semibold text-stone-800 mb-1">
                        Nom de l’établissement / Marque *
                      </label>
                      <input
                        id="partner-org"
                        type="text"
                        required
                        maxLength={80}
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="Ex: Terrasse Chez Ntemba"
                        className="w-full min-h-[42px] px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="partner-cat" className="block text-xs font-semibold text-stone-800 mb-1">
                        Type de partenariat
                      </label>
                      <select
                        id="partner-cat"
                        value={partnerCat}
                        onChange={(e) => setPartnerCat(e.target.value as PartnerRequestItem['category'])}
                        className="w-full min-h-[42px] px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="Bar / Nganda / Lounge">Bar / Nganda / Lounge</option>
                        <option value="Brasserie / Distributeur">Brasserie / Distributeur</option>
                        <option value="Sponsor Événement">Sponsor Événement</option>
                        <option value="Paiement Mobile">Paiement Mobile</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="partner-commune" className="block text-xs font-semibold text-stone-800 mb-1">
                        Commune principale
                      </label>
                      <select
                        id="partner-commune"
                        value={partnerCommune}
                        onChange={(e) => setPartnerCommune(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {KINSHASA_COMMUNES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="partner-contact" className="block text-xs font-semibold text-stone-800 mb-1">
                        Téléphone WhatsApp ou Email *
                      </label>
                      <input
                        id="partner-contact"
                        type="text"
                        required
                        maxLength={80}
                        value={partnerContact}
                        onChange={(e) => setPartnerContact(e.target.value)}
                        placeholder="+243 81 ... ou email@..."
                        className="w-full min-h-[42px] px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="partner-msg" className="block text-xs font-semibold text-stone-800 mb-1">
                      Offre / Action Bière ou message (optionnel)
                    </label>
                    <textarea
                      id="partner-msg"
                      rows={2}
                      maxLength={300}
                      value={partnerMessage}
                      onChange={(e) => setPartnerMessage(e.target.value)}
                      placeholder="Ex: Sponsoring soirée vendredi, mise en avant Action Bière sur la bannière TV..."
                      className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Envoyer ma demande de partenariat</span>
                  </button>
                </form>

                {partnerRequests.length > 0 && (
                  <div className="pt-3 border-t border-stone-100 space-y-2">
                    <div className="text-xs font-semibold text-stone-800">
                      Vos demandes enregistrées ({partnerRequests.length})
                    </div>
                    {partnerRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-start justify-between gap-2 rounded-xl bg-stone-50 border border-stone-200 p-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-stone-900 truncate">
                            {req.orgName}{' '}
                            <span className="text-[10px] font-normal text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                              {req.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-500 truncate">
                            {req.commune} · {req.contact}
                          </div>
                          {req.message && (
                            <p className="text-[11px] text-stone-600 line-clamp-2">{req.message}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePartnerRequest(req.id)}
                          aria-label={`Supprimer la demande ${req.orgName}`}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* PAGE 3: A PROPOS */}
      {activeTab === 'about' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-700">
              <Info className="w-4 h-4" aria-hidden="true" />
              <span className="text-xs font-semibold">À propos de BièreNaCoin</span>
            </div>
            <h2 className="font-display text-lg font-bold text-stone-900">
              Le comparateur de prix de bières géolocalisé à Kinshasa
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              À Kinshasa, le prix d’une Primus, d’une Turbo King, d’une Mutzig ou d’une Simba peut doubler entre une terrasse de Bandal, Matonge ou Limete et un lounge de la Gombe. BièreNaCoin aide les consommateurs à repérer en un coup d’œil la bière la plus fraîche au meilleur prix en Francs Congolais (CDF).
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-stone-900">
              Pensé pour la réalité kinoise
            </h3>
            <ul className="space-y-2.5 text-xs text-stone-600">
              <li className="flex items-start gap-2">
                <Snowflake className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-stone-900">Indicateurs locaux :</strong> bière bien glacée, groupe électrogène en cas de coupure SNEL, musique live et paiements M-Pesa / Airtel / Orange Money.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-stone-900">Repères locaux :</strong> ajout facile de ngandas et dépôts-bars non référencés avec des repères précis (« en face de l’arrêt... »).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-stone-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong className="text-stone-900">Données communautaires &amp; Google Maps :</strong> lieux découverts en direct via Google Maps Platform et enrichis en deux clics par la communauté.
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => onSelectTab('map')}
        className="w-full min-h-[44px] rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800 cursor-pointer"
      >
        Retour à la carte de Kinshasa
      </button>
    </div>
  );
};
