import React from 'react';
import { Beer, Bookmark, Flame, MapPin, Plus } from 'lucide-react';
import { AppTab, ManagedPageId } from '../types/kinbiere';

interface MobileBottomNavProps {
  activeTab: AppTab;
  enabledPages: Record<ManagedPageId, boolean>;
  onSelectTab: (tab: AppTab) => void;
  onOpenAddSpot: () => void;
  happyHourCount: number;
  favoritesCount: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  enabledPages,
  onSelectTab,
  onOpenAddSpot,
  happyHourCount,
  favoritesCount,
}) => {
  return (
    <nav
      aria-label="Menu mobile"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-safe"
    >
      <div className="grid grid-cols-5 h-[56px] items-center">
        {/* 1. Carte */}
        <button
          type="button"
          disabled={!enabledPages.map}
          onClick={() => onSelectTab('map')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
            !enabledPages.map
              ? 'opacity-30 cursor-not-allowed text-stone-400'
              : activeTab === 'map'
                ? 'text-amber-600 cursor-pointer'
                : 'text-stone-500 hover:text-stone-800 cursor-pointer'
          }`}
        >
          <MapPin className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none whitespace-nowrap">
            Carte
          </span>
        </button>

        {/* 2. Prix CDF */}
        <button
          type="button"
          disabled={!enabledPages.prices}
          onClick={() => onSelectTab('prices')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
            !enabledPages.prices
              ? 'opacity-30 cursor-not-allowed text-stone-400'
              : activeTab === 'prices'
                ? 'text-amber-600 cursor-pointer'
                : 'text-stone-500 hover:text-stone-800 cursor-pointer'
          }`}
        >
          <Beer className="w-5 h-5" aria-hidden="true" />
          <span className="text-[11px] font-medium leading-none whitespace-nowrap">
            Prix CDF
          </span>
        </button>

        {/* 3. Ajouter un spot (entre Prix CDF et Happy Hours) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenAddSpot}
            aria-label="Ajouter un spot"
            className="min-h-[44px] min-w-[52px] px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white flex flex-col items-center justify-center gap-0.5 shadow-sm transition-colors cursor-pointer active:scale-[0.96]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
              Spot
            </span>
          </button>
        </div>

        {/* 4. Action Bière */}
        <button
          type="button"
          disabled={!enabledPages.happy_hours}
          onClick={() => onSelectTab('happy_hours')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
            !enabledPages.happy_hours
              ? 'opacity-30 cursor-not-allowed text-stone-400'
              : activeTab === 'happy_hours'
                ? 'text-amber-600 cursor-pointer'
                : 'text-stone-500 hover:text-stone-800 cursor-pointer'
          }`}
        >
          <div className="flex items-center justify-center">
            <Flame className="w-5 h-5" aria-hidden="true" />
            {happyHourCount > 0 && (
              <span className="ml-0.5 text-[10px] font-mono font-semibold tabular-nums">
                {happyHourCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium leading-none whitespace-nowrap">
            Action Bière
          </span>
        </button>

        {/* 5. Favoris */}
        <button
          type="button"
          disabled={!enabledPages.favorites}
          onClick={() => onSelectTab('favorites')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
            !enabledPages.favorites
              ? 'opacity-30 cursor-not-allowed text-stone-400'
              : activeTab === 'favorites'
                ? 'text-amber-600 cursor-pointer'
                : 'text-stone-500 hover:text-stone-800 cursor-pointer'
          }`}
        >
          <div className="flex items-center justify-center">
            <Bookmark className="w-5 h-5" aria-hidden="true" />
            {favoritesCount > 0 && (
              <span className="ml-0.5 text-[10px] font-mono font-semibold tabular-nums">
                {favoritesCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium leading-none whitespace-nowrap">
            Favoris
          </span>
        </button>
      </div>
    </nav>
  );
};
