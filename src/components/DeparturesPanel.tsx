import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getProductMeta } from '../constants/transit';
import type { Departure, TransitProduct, VbbStop } from '../types/transit';
import {
  formatClockTime,
  formatDelay,
  formatRelativeMinutes,
} from '../utils/interpolation';

interface DeparturesPanelProps {
  stop: VbbStop;
  departures: Departure[];
  isLoading: boolean;
  error: string | null;
  lastUpdatedAt: number | null;
  onRefresh: () => void;
  onClose: () => void;
  onSelectTripOnMap: (tripId: string) => void;
  trackedTripIds: Set<string>;
}

export function DeparturesPanel({
  stop,
  departures,
  isLoading,
  error,
  lastUpdatedAt,
  onRefresh,
  onClose,
  onSelectTripOnMap,
  trackedTripIds,
}: DeparturesPanelProps) {
  const [modeFilter, setModeFilter] = useState<'all' | TransitProduct>('all');

  const availableModes = useMemo(() => {
    const found = new Set<TransitProduct>();
    for (const dep of departures) {
      const p = dep.line?.product as TransitProduct;
      if (p) found.add(p);
    }
    return Array.from(found);
  }, [departures]);

  const filteredDepartures = useMemo(() => {
    if (modeFilter === 'all') return departures;
    return departures.filter((d) => d.line?.product === modeFilter);
  }, [departures, modeFilter]);

  const nowMs = Date.now();

  return (
    <div className="flex flex-col h-full">
      {/* Stop Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">
            Live Departure Board
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white leading-snug">
            {stop.name}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span>ID {stop.id}</span>
            {lastUpdatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Updated{' '}
                  {new Date(lastUpdatedAt).toLocaleTimeString('de-DE', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  })}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh departures"
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to hubs"
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Filter Bar */}
      {availableModes.length > 1 && (
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setModeFilter('all')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
              modeFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All ({departures.length})
          </button>
          {availableModes.map((mode) => {
            const meta = getProductMeta(mode);
            const active = modeFilter === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setModeFilter(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Departures List */}
      <div className="flex-1 overflow-y-auto">
        {error && (
          <div className="m-4 p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={onRefresh}
              className="px-2.5 py-1 font-semibold rounded bg-rose-600 text-white hover:bg-rose-500 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading && departures.length === 0 && (
          <div className="p-4 space-y-3">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-11 rounded-md bg-slate-100 dark:bg-slate-800/70 animate-pulse"
              />
            ))}
          </div>
        )}

        {!isLoading && !error && filteredDepartures.length === 0 && (
          <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No departures scheduled within the next 60 minutes.
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredDepartures.map((dep, idx) => {
            const meta = getProductMeta(dep.line?.product);
            const bgColor = dep.line?.color?.bg || meta.color;
            const fgColor = dep.line?.color?.fg || meta.textColor;
            const actualTime = dep.when || dep.plannedWhen;
            const delayInfo = formatDelay(dep.delay);
            const rel = formatRelativeMinutes(actualTime, nowMs);
            const isTracked = trackedTripIds.has(dep.tripId);

            return (
              <div
                key={`${dep.tripId}-${idx}`}
                className="px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-12 py-1 text-center text-xs font-bold font-mono rounded-xs shrink-0 truncate"
                    style={{ backgroundColor: bgColor, color: fgColor }}
                  >
                    {dep.line?.name || meta.shortCode}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {dep.direction}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {dep.platform && <span>Pl. {dep.platform}</span>}
                      {dep.platform && <span aria-hidden="true">·</span>}
                      <span
                        className={
                          delayInfo.tone === 'major'
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : delayInfo.tone === 'minor'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : delayInfo.tone === 'ontime'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : ''
                        }
                      >
                        {delayInfo.label}
                      </span>
                      {isTracked && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onSelectTripOnMap(dep.tripId)}
                            className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                          >
                            Track on map
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 font-mono">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {rel}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatClockTime(actualTime)}
                    {dep.plannedWhen &&
                      dep.when &&
                      dep.plannedWhen !== dep.when && (
                        <span className="ml-1 line-through opacity-70">
                          {formatClockTime(dep.plannedWhen)}
                        </span>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
