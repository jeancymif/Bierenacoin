import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown } from 'lucide-react';
import {
  BEER_CATALOG,
  BRACONGO_FLAGSHIP_IDS,
  BRALIMA_FLAGSHIP_IDS,
  formatCdf,
  KINSHASA_COMMUNES,
} from '../data/kinshasaCatalog';
import { BarSpot, BeerBrandId, CommuneId } from '../types/kinbiere';

interface CommuneChartDatum {
  communeId: Exclude<CommuneId, 'all'>;
  name: string;
  shortName: string;
  avgPrice: number;
  minPrice: number;
  sampleCount: number;
}

interface CommunePriceChartProps {
  spots: BarSpot[];
  selectedBrand: BeerBrandId | 'all';
  bralimaFlagshipOnly: boolean;
  bracongoFlagshipOnly?: boolean;
  activeCommune: CommuneId;
  onSelectCommune: (commune: CommuneId) => void;
}

const SHORT_COMMUNE_LABELS: Record<Exclude<CommuneId, 'all'>, string> = {
  bandalungwa: 'Bandal',
  matonge: 'Matonge',
  limete: 'Limete',
  gombe: 'Gombe',
  ngaliema: 'Ngaliema',
  kintambo: 'Kintambo',
};

export const CommunePriceChart: React.FC<CommunePriceChartProps> = ({
  spots,
  selectedBrand,
  bralimaFlagshipOnly,
  bracongoFlagshipOnly,
  activeCommune,
  onSelectCommune,
}) => {
  const targetBrands = useMemo<BeerBrandId[]>(() => {
    if (selectedBrand !== 'all') return [selectedBrand];
    if (bralimaFlagshipOnly) return BRALIMA_FLAGSHIP_IDS;
    if (bracongoFlagshipOnly) return BRACONGO_FLAGSHIP_IDS;
    return BEER_CATALOG.map((b) => b.id);
  }, [selectedBrand, bralimaFlagshipOnly, bracongoFlagshipOnly]);

  const scopeLabel = useMemo(() => {
    if (selectedBrand !== 'all') {
      const info = BEER_CATALOG.find((b) => b.id === selectedBrand);
      return info ? `${info.name} ${info.format}` : 'Bière sélectionnée';
    }
    if (bralimaFlagshipOnly) return 'Gamme Bralima (Primus, Turbo King, Mutzig)';
    if (bracongoFlagshipOnly) return 'Gamme Bracongo (Skol, Nkoyi, Beaufort)';
    return 'Toutes bières confondues';
  }, [selectedBrand, bralimaFlagshipOnly, bracongoFlagshipOnly]);

  const chartData = useMemo<CommuneChartDatum[]>(() => {
    const rows: CommuneChartDatum[] = [];

    for (const commune of KINSHASA_COMMUNES) {
      const values: number[] = [];
      for (const spot of spots) {
        if (spot.commune !== commune.id || !spot.community?.prices) continue;
        for (const brandId of targetBrands) {
          const val = spot.community.prices[brandId];
          if (typeof val === 'number' && Number.isFinite(val)) {
            values.push(val);
          }
        }
      }

      if (values.length > 0) {
        const sum = values.reduce((acc, v) => acc + v, 0);
        rows.push({
          communeId: commune.id,
          name: commune.name,
          shortName: SHORT_COMMUNE_LABELS[commune.id],
          avgPrice: Math.round(sum / values.length),
          minPrice: Math.min(...values),
          sampleCount: values.length,
        });
      }
    }

    return rows.sort((a, b) => a.avgPrice - b.avgPrice);
  }, [spots, targetBrands]);

  const cheapest = chartData[0];

  return (
    <section
      aria-label="Comparatif des prix moyens par commune à Kinshasa"
      className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-bold text-stone-900">
            Prix moyen par commune (CDF)
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">{scopeLabel}</p>
        </div>

        {cheapest && (
          <button
            type="button"
            onClick={() => onSelectCommune(cheapest.communeId)}
            className="text-right shrink-0 cursor-pointer group"
          >
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Moins chère : {cheapest.shortName}</span>
            </div>
            <div className="font-mono text-xs font-bold text-stone-900 tabular-nums group-hover:underline">
              {formatCdf(cheapest.avgPrice)}
            </div>
          </button>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="rounded-xl bg-stone-50 border border-stone-200 px-3.5 py-5 text-center space-y-1">
          <p className="text-xs font-medium text-stone-700">
            Aucun relevé de prix en CDF pour cette sélection.
          </p>
          <p className="text-[11px] text-stone-500">
            Signalez un prix sur la fiche d’un bar ou ajoutez un nganda pour comparer les communes de Kinshasa en direct.
          </p>
        </div>
      ) : (
        <>
          <div className="h-[195px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#57534e' }}
                  axisLine={{ stroke: '#d6d3d1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#57534e' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: '#f5f5f4' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0].payload as CommuneChartDatum;
                    return (
                      <div className="rounded-xl bg-stone-900 text-white px-3 py-2 shadow-lg text-xs space-y-1">
                        <div className="font-display font-bold">{item.name}</div>
                        <div className="font-mono tabular-nums text-amber-300">
                          Moyenne : {formatCdf(item.avgPrice)}
                        </div>
                        <div className="font-mono tabular-nums text-stone-300">
                          Min : {formatCdf(item.minPrice)} · {item.sampleCount} relevé(s)
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="avgPrice"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                  onClick={(entry) => {
                    const communeId = (entry as unknown as CommuneChartDatum)?.communeId;
                    if (communeId) {
                      onSelectCommune(
                        activeCommune === communeId ? 'all' : communeId
                      );
                    }
                  }}
                  className="cursor-pointer"
                >
                  {chartData.map((entry, idx) => {
                    const isCheapest = idx === 0;
                    const isSelected = activeCommune === entry.communeId;
                    const fill = isSelected
                      ? '#d97706'
                      : isCheapest
                        ? '#059669'
                        : '#44403c';
                    return <Cell key={entry.communeId} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone-500 pt-0.5">
            <span>Cliquez sur une barre pour filtrer la commune</span>
            <span className="font-mono tabular-nums">
              {chartData.length} commune(s) comparée(s)
            </span>
          </div>
        </>
      )}
    </section>
  );
};
