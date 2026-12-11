import React, { useState } from 'react';
import { Search, Snowflake, Flame, Zap, Smartphone, ArrowUpDown, Beer, MapPin, X } from 'lucide-react';
import {
  BEER_CATALOG,
  BRACONGO_FLAGSHIP_IDS,
  BRALIMA_FLAGSHIP_IDS,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import { BeerBrandId, CommuneId, FilterState, SortMode } from '../types/kinbiere';

interface FilterStripProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onSubmitSearch: (queryText: string) => void;
}

export const FilterStrip: React.FC<FilterStripProps> = ({
  filters,
  onChange,
  onSubmitSearch,
}) => {
  const [communeModalOpen, setCommuneModalOpen] = useState(false);
  const [beerModalOpen, setBeerModalOpen] = useState(false);
  const [breweryModalTab, setBreweryModalTab] = useState<'all' | 'Bracongo' | 'Bralima' | 'Brasimba'>('all');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitSearch(filters.searchQuery);
  };

  const handleToggleBralima = () => {
    const nextBralima = !filters.bralimaFlagshipOnly;
    const brandFitsBralima =
      filters.brand === 'all' || BRALIMA_FLAGSHIP_IDS.includes(filters.brand);
    onChange({
      ...filters,
      bralimaFlagshipOnly: nextBralima,
      bracongoFlagshipOnly: false,
      brand: nextBralima && !brandFitsBralima ? 'all' : filters.brand,
    });
  };

  const handleToggleBracongo = () => {
    const nextBracongo = !filters.bracongoFlagshipOnly;
    const brandFitsBracongo =
      filters.brand === 'all' || BRACONGO_FLAGSHIP_IDS.includes(filters.brand);
    onChange({
      ...filters,
      bracongoFlagshipOnly: nextBracongo,
      bralimaFlagshipOnly: false,
      brand: nextBracongo && !brandFitsBracongo ? 'all' : filters.brand,
    });
  };

  const activeCommuneName =
    filters.commune === 'all'
      ? 'Tout Kinshasa'
      : (KINSHASA_COMMUNES.find((c) => c.id === filters.commune)?.name ?? 'Commune');

  const activeBrandName =
    filters.brand === 'all'
      ? 'Toutes les bières'
      : (BEER_CATALOG.find((b) => b.id === filters.brand)?.name ?? 'Bières');

  return (
    <div className="bg-white border-b border-stone-200 px-4 py-3 space-y-2.5">
      {/* Search & Sort row */}
      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Chercher un nganda, avenue, repère..."
            aria-label="Rechercher un bar ou une adresse à Kinshasa"
            className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-stone-50 border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
          />
        </div>

        <div className="relative shrink-0">
          <label htmlFor="sort-select" className="sr-only">
            Trier les résultats
          </label>
          <div className="flex items-center bg-stone-50 border border-stone-200 rounded-xl px-2.5 min-h-[44px]">
            <ArrowUpDown className="w-3.5 h-3.5 text-stone-500 mr-1.5 shrink-0" aria-hidden="true" />
            <select
              id="sort-select"
              value={filters.sortBy}
              onChange={(e) => onChange({ ...filters, sortBy: e.target.value as SortMode })}
              className="bg-transparent text-xs font-medium text-stone-800 focus:outline-none cursor-pointer pr-1"
            >
              <option value="price_asc">Moins cher</option>
              <option value="distance_asc">Plus proche</option>
              <option value="popular">Plus confirmés</option>
            </select>
          </div>
        </div>
      </form>

      {/* Commune, Beer & Ice-Cold Quick Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setCommuneModalOpen(true)}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Commune : {activeCommuneName}</span>
          <span className="text-[10px] text-stone-500 font-mono">▾</span>
        </button>

        <button
          type="button"
          onClick={() => setBeerModalOpen(true)}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0 border border-amber-200"
        >
          <Beer className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Bière : {activeBrandName}</span>
          <span className="text-[10px] text-amber-700 font-mono">▾</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, iceColdOnly: !filters.iceColdOnly })}
          aria-pressed={filters.iceColdOnly}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0 border ${
            filters.iceColdOnly
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Bière glacée</span>
        </button>
      </div>

      {/* Commune Selection Modal */}
      {communeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-stone-900">
                Sélectionner une commune de Kinshasa
              </h3>
              <button
                type="button"
                onClick={() => setCommuneModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  onChange({ ...filters, commune: 'all' });
                  setCommuneModalOpen(false);
                }}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer border ${
                  filters.commune === 'all'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                Tout Kinshasa
              </button>
              {KINSHASA_COMMUNES.map((c) => {
                const active = filters.commune === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onChange({ ...filters, commune: c.id as CommuneId });
                      setCommuneModalOpen(false);
                    }}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer border ${
                      active
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                    }`}
                  >
                    <div>{c.name}</div>
                    <div className="text-[10px] font-normal opacity-80">{c.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Beer Selection Modal */}
      {beerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-stone-900">
                Sélectionner une marque de bière
              </h3>
              <button
                type="button"
                onClick={() => setBeerModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Onglets de filtrage par brasserie */}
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
                  onClick={() => setBreweryModalTab(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    breweryModalTab === tab.id
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 max-h-[55vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => {
                  onChange({ ...filters, brand: 'all' });
                  setBeerModalOpen(false);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer border ${
                  filters.brand === 'all'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                Toutes les bières
              </button>
              {BEER_CATALOG.filter(
                (beer) => breweryModalTab === 'all' || beer.brewery === breweryModalTab
              ).map((beer) => {
                const active = filters.brand === beer.id;
                const badgeColor =
                  beer.brewery === 'Bracongo'
                    ? 'bg-blue-100 text-blue-900 border-blue-200'
                    : beer.brewery === 'Bralima'
                      ? 'bg-amber-100 text-amber-900 border-amber-200'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-200';

                return (
                  <button
                    key={beer.id}
                    type="button"
                    onClick={() => {
                      onChange({ ...filters, brand: beer.id as BeerBrandId });
                      setBeerModalOpen(false);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-left flex items-center justify-between transition-colors cursor-pointer border ${
                      active
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                    }`}
                  >
                    <span className="truncate pr-2">
                      {beer.name} <span className="opacity-75 font-normal">({beer.format})</span>
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                        active ? 'bg-white/20 text-white border-white/30' : badgeColor
                      }`}
                    >
                      {beer.brewery}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Local Kinshasa quick-indicator toggles */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={handleToggleBracongo}
          aria-pressed={filters.bracongoFlagshipOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.bracongoFlagshipOnly
              ? 'bg-blue-600 border-blue-700 text-white'
              : 'bg-blue-50/80 border-blue-200 text-blue-950 hover:bg-blue-100'
          }`}
        >
          <Beer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Bracongo (Skol · Nkoyi · Beaufort)</span>
        </button>

        <button
          type="button"
          onClick={handleToggleBralima}
          aria-pressed={filters.bralimaFlagshipOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.bralimaFlagshipOnly
              ? 'bg-amber-600 border-amber-700 text-white'
              : 'bg-amber-50/70 border-amber-200 text-amber-950 hover:bg-amber-100'
          }`}
        >
          <Beer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Bralima (Primus · Turbo King · Mutzig)</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, iceColdOnly: !filters.iceColdOnly })}
          aria-pressed={filters.iceColdOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.iceColdOnly
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Bière glacée</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, happyHourOnly: !filters.happyHourOnly })}
          aria-pressed={filters.happyHourOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.happyHourOnly
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Action Bière</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, generatorOnly: !filters.generatorOnly })}
          aria-pressed={filters.generatorOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.generatorOnly
              ? 'bg-stone-900 border-stone-900 text-white'
              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Groupe SNEL</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ ...filters, mobileMoneyOnly: !filters.mobileMoneyOnly })}
          aria-pressed={filters.mobileMoneyOnly}
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filters.mobileMoneyOnly
              ? 'bg-stone-900 border-stone-900 text-white'
              : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mobile Money</span>
        </button>
      </div>
    </div>
  );
};
