import React from 'react';
import {
  Flame,
  MessageCircle,
  Navigation,
  Plus,
  RefreshCw,
  Tag,
} from 'lucide-react';
import {
  formatDistance,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import { BarSpot, BeerBrandId, CommuneId } from '../types/kinbiere';
import { buildWhatsAppShareUrl } from '../utils/whatsappShare';
import { SpotCard } from './SpotCard';

interface ActionBiereViewProps {
  confirmedSpots: BarSpot[];
  discoveredPromoSpots: BarSpot[];
  activeCommune: CommuneId;
  selectedBrand: BeerBrandId | 'all';
  favoriteIds: string[];
  isLoading: boolean;
  onOpenDetail: (spot: BarSpot) => void;
  onToggleFavorite: (spotId: string) => void;
  onRouteTo: (spot: BarSpot) => void;
  onRefreshPromos: () => void;
  onOpenAddPromoSpot: () => void;
}

export const ActionBiereView: React.FC<ActionBiereViewProps> = ({
  confirmedSpots,
  discoveredPromoSpots,
  activeCommune,
  selectedBrand,
  favoriteIds,
  isLoading,
  onOpenDetail,
  onToggleFavorite,
  onRouteTo,
  onRefreshPromos,
  onOpenAddPromoSpot,
}) => {
  const communeLabel =
    activeCommune === 'all'
      ? 'Tout Kinshasa'
      : (KINSHASA_COMMUNES.find((c) => c.id === activeCommune)?.name ?? 'Kinshasa');

  return (
    <div className="space-y-4">
      {/* Action Bière Header Banner */}
      <div className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Action Bière · {communeLabel}</span>
            </div>
            <h2 className="mt-1 font-display text-base font-bold text-stone-900">
              Bars &amp; dépôts avec promotions bière
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              Consultez les actions en cours confirmées sur place ou publiez la promo d’un bar détecté dans la zone.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshPromos}
            disabled={isLoading}
            aria-label="Actualiser les bars avec promotions"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-3 text-xs">
            <span>
              <strong className="font-mono text-amber-700 tabular-nums">
                {confirmedSpots.length}
              </strong>{' '}
              <span className="text-stone-600">confirmée(s)</span>
            </span>
            <span aria-hidden="true" className="text-stone-300">·</span>
            <span>
              <strong className="font-mono text-stone-900 tabular-nums">
                {discoveredPromoSpots.length}
              </strong>{' '}
              <span className="text-stone-600">bars repérés</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenAddPromoSpot}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Publier une Action Bière</span>
          </button>
        </div>
      </div>

      {/* Section 1: Confirmed active beer promotions */}
      <section className="space-y-2.5" aria-label="Promotions bière confirmées">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-stone-500">
            Actions Bière confirmées ({confirmedSpots.length})
          </h3>
        </div>

        {confirmedSpots.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-5 text-center space-y-2">
            <Tag className="w-6 h-6 text-amber-500 mx-auto" aria-hidden="true" />
            <p className="text-xs font-medium text-stone-800">
              Aucune promotion bière confirmée pour ce filtre à {communeLabel}.
            </p>
            <p className="text-xs text-stone-500 max-w-xs mx-auto">
              Sélectionnez un bar ci-dessous pour signaler son action en cours (ex. 2 achetées = 1 offerte) et gagner +15 pts.
            </p>
          </div>
        ) : (
          confirmedSpots.map((spot) => (
            <SpotCard
              key={spot.id}
              spot={spot}
              selectedBrand={selectedBrand}
              isFavorite={favoriteIds.includes(spot.id)}
              onOpenDetail={onOpenDetail}
              onToggleFavorite={onToggleFavorite}
              onRouteTo={onRouteTo}
            />
          ))
        )}
      </section>

      {/* Section 2: Real bars detected via Google Maps matching promo/happy hour search */}
      <section className="space-y-2.5" aria-label="Bars et terrasses repérés pour promotions">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-stone-500">
            Bars &amp; terrasses actifs dans la zone ({discoveredPromoSpots.length})
          </h3>
        </div>

        {isLoading && discoveredPromoSpots.length === 0 ? (
          <div className="space-y-2.5" aria-live="polite">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2 animate-pulse"
              >
                <div className="h-4 w-2/3 bg-stone-200 rounded" />
                <div className="h-3 w-1/2 bg-stone-100 rounded" />
                <div className="h-9 w-full bg-stone-100 rounded-xl" />
              </div>
            ))}
          </div>
        ) : discoveredPromoSpots.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-5 text-center text-xs text-stone-500">
            Aucun autre établissement détecté pour le moment dans ce filtre. Changez de commune ou actualisez.
          </div>
        ) : (
          discoveredPromoSpots.map((spot) => {
            const communeName =
              KINSHASA_COMMUNES.find((c) => c.id === spot.commune)?.name ?? 'Kinshasa';
            return (
              <article
                key={spot.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 hover:border-stone-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h4 className="font-display text-sm font-bold text-stone-900 truncate">
                      {spot.name}
                    </h4>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
                      <span className="font-medium text-stone-700">{communeName}</span>
                      {typeof spot.distanceMeters === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDistance(spot.distanceMeters)}
                          </span>
                        </>
                      )}
                      {typeof spot.rating === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            ★ {spot.rating.toFixed(1)}
                            {spot.userRatingCount ? ` (${spot.userRatingCount})` : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-700">
                    À confirmer
                  </span>
                </div>

                <p className="text-xs text-stone-600 line-clamp-1">{spot.address}</p>

                <div className="pt-2 border-t border-stone-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(spot)}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    + Signaler l’action bière (+15 pts)
                  </button>
                  <button
                    type="button"
                    onClick={() => onRouteTo(spot)}
                    className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-800 text-xs font-medium cursor-pointer"
                    aria-label={`Itinéraire vers ${spot.name}`}
                  >
                    <Navigation className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    <span>Y aller</span>
                  </button>
                  <a
                    href={buildWhatsAppShareUrl(spot)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Partager ${spot.name} sur WhatsApp`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};
