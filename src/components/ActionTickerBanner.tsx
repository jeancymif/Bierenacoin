import React from 'react';
import { Flame } from 'lucide-react';
import { BarSpot } from '../types/kinbiere';

interface ActionTickerBannerProps {
  spots: BarSpot[];
  onOpenDetail: (spot: BarSpot) => void;
}

export const ActionTickerBanner: React.FC<ActionTickerBannerProps> = ({
  spots,
  onOpenDetail,
}) => {
  const activePromoSpots = spots.filter((s) => s.community?.happyHourActive);

  if (activePromoSpots.length === 0) return null;

  // Duplicate list to create a seamless infinite loop from right to left
  const loopedSpots = [...activePromoSpots, ...activePromoSpots, ...activePromoSpots];

  return (
    <div
      aria-label="Bandeau défilant Actions Bière TV"
      className="fixed bottom-[56px] lg:bottom-0 left-0 right-0 z-30 bg-stone-900/95 backdrop-blur-md text-stone-100 px-3 py-2 border-t border-amber-500/60 shadow-xl flex items-center gap-3 overflow-hidden pointer-events-auto"
    >
      <div className="flex items-center gap-1.5 bg-amber-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0 z-10 shadow-sm">
        <Flame className="w-3.5 h-3.5 text-amber-100 animate-pulse" aria-hidden="true" />
        <span>Action Bière TV</span>
      </div>

      <div className="relative flex-1 overflow-hidden whitespace-nowrap">
        <div className="animate-marquee items-center text-xs font-medium">
          {loopedSpots.map((spot, idx) => (
            <button
              key={`${spot.id}-${idx}`}
              type="button"
              onClick={() => onOpenDetail(spot)}
              className="inline-flex items-center gap-2 hover:underline text-stone-100 cursor-pointer shrink-0 px-4"
            >
              <span className="font-bold text-amber-400">{spot.name}</span>
              <span className="text-stone-400 font-mono text-[11px]">({spot.commune})</span>
              <span className="text-white font-semibold bg-amber-600/60 px-2 py-0.5 rounded">
                {spot.community?.happyHourPromo || 'Promotion active'}
              </span>
              <span className="text-amber-500 ml-3">◆</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
