import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  Flame,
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
import { BarSpot, BeerBrandId } from '../types/kinbiere';
import { buildWhatsAppShareUrl } from '../utils/whatsappShare';

interface SpotCardProps {
  spot: BarSpot;
  selectedBrand: BeerBrandId | 'all';
  isFavorite: boolean;
  onOpenDetail: (spot: BarSpot) => void;
  onToggleFavorite: (spotId: string) => void;
  onRouteTo: (spot: BarSpot) => void;
}

export const SpotCard: React.FC<SpotCardProps> = ({
  spot,
  selectedBrand,
  isFavorite,
  onOpenDetail,
  onToggleFavorite,
  onRouteTo,
}) => {
  const community = spot.community;
  const communeName =
    KINSHASA_COMMUNES.find((c) => c.id === spot.commune)?.name ?? 'Kinshasa';

  let displayPrice: number | undefined;
  let displayBrandName = '';
  let displayFormat = '';

  if (community?.prices) {
    if (selectedBrand !== 'all' && typeof community.prices[selectedBrand] === 'number') {
      displayPrice = community.prices[selectedBrand];
      const info = BEER_CATALOG.find((b) => b.id === selectedBrand);
      displayBrandName = info?.name ?? '';
      displayFormat = info?.format ?? '';
    } else {
      let minVal = Infinity;
      for (const item of BEER_CATALOG) {
        const val = community.prices[item.id];
        if (typeof val === 'number' && val < minVal) {
          minVal = val;
          displayBrandName = item.name;
          displayFormat = item.format;
        }
      }
      if (Number.isFinite(minVal)) {
        displayPrice = minVal;
      }
    }
  }

  const mobilePayments = (community?.paymentMethods ?? []).filter((m) => m !== 'cash');

  return (
    <article className="bg-white rounded-2xl border border-stone-200 p-4 transition-colors hover:border-stone-300">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenDetail(spot)}
          className="text-left flex-1 min-w-0 cursor-pointer"
        >
          <h3 className="font-display text-base font-bold text-stone-900 truncate">
            {spot.name}
          </h3>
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
                </span>
              </>
            )}
            {spot.source === 'community' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-medium">Spot communauté</span>
              </>
            )}
          </div>
        </button>

        {/* Right-aligned tabular price block */}
        <button
          type="button"
          onClick={() => onOpenDetail(spot)}
          className="text-right shrink-0 cursor-pointer"
        >
          {typeof displayPrice === 'number' ? (
            <div>
              <div className="font-mono text-base font-bold text-stone-900 tabular-nums">
                {formatCdf(displayPrice)}
              </div>
              <div className="text-[11px] text-stone-500">
                {displayBrandName} {displayFormat}
              </div>
            </div>
          ) : (
            <span className="text-xs font-semibold text-amber-700 hover:underline">
              + Signaler prix
            </span>
          )}
        </button>
      </div>

      {/* Local landmark */}
      <p className="mt-2 text-xs text-stone-600 line-clamp-1">
        {community?.landmark ? `Repère : ${community.landmark}` : spot.address}
      </p>

      {/* Happy Hour notice (clean hairline box, no border-l-4) */}
      {community?.happyHourActive && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950">
          <div className="flex items-center gap-1.5 font-semibold min-w-0">
            <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {community.happyHourPromo || 'Action Bière active'}
            </span>
          </div>
          {community.happyHourUntil && (
            <span className="font-mono text-[11px] text-amber-800 shrink-0 tabular-nums">
              jusqu’à {community.happyHourUntil}
            </span>
          )}
        </div>
      )}

      {/* Unboxed local Kinshasa indicators */}
      {community && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
          {community.isIceCold && (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bière glacée</span>
            </span>
          )}
          {community.hasGenerator && (
            <span className="inline-flex items-center gap-1 text-stone-700">
              <Zap className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              <span>Groupe OK</span>
            </span>
          )}
          {mobilePayments.length > 0 && (
            <span>
              {mobilePayments.map((m) => PAYMENT_LABELS[m]).join(' / ')}
            </span>
          )}
          {community.confirmations > 0 && (
            <span className="inline-flex items-center gap-1 text-stone-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span className="font-mono tabular-nums">{community.confirmations}</span>
            </span>
          )}
        </div>
      )}

      {/* Card actions */}
      <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenDetail(spot)}
          className="flex-1 min-h-[40px] rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-semibold transition-colors cursor-pointer"
        >
          {community ? 'Mettre à jour (+15 pts)' : 'Voir & signaler prix'}
        </button>

        <button
          type="button"
          onClick={() => onRouteTo(spot)}
          className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-800 text-xs font-medium transition-colors cursor-pointer"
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
          title="Partager sur WhatsApp (coordonnées, itinéraire, prix)"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
        </a>

        <button
          type="button"
          onClick={() => onToggleFavorite(spot.id)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? 'Retirer des favoris' : 'Enregistrer en favori'}
          className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
            isFavorite
              ? 'bg-amber-50 border-amber-300 text-amber-700'
              : 'border-stone-200 text-stone-500 hover:text-stone-800 hover:bg-stone-50'
          }`}
        >
          <Bookmark className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
