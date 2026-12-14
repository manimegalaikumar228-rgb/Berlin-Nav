import { ArrowLeft, Crosshair, MapPin } from 'lucide-react';
import { getProductMeta } from '../constants/transit';
import type { InterpolatedPosition, RadarMovement, VbbStop } from '../types/transit';
import { formatClockTime, formatDelay } from '../utils/interpolation';

interface VehicleInspectorProps {
  movement: RadarMovement;
  livePosition: InterpolatedPosition | null;
  onCenterVehicle: (lat: number, lng: number) => void;
  onSelectStop: (stop: VbbStop) => void;
  onClose: () => void;
}

export function VehicleInspector({
  movement,
  livePosition,
  onCenterVehicle,
  onSelectStop,
  onClose,
}: VehicleInspectorProps) {
  const meta = getProductMeta(movement.line?.product);
  const bgColor = movement.line?.color?.bg || meta.color;
  const fgColor = movement.line?.color?.fg || meta.textColor;

  const lat = livePosition?.lat ?? movement.location.latitude;
  const lng = livePosition?.lng ?? movement.location.longitude;
  const bearing = livePosition?.bearing ?? 0;

  const stopovers = movement.nextStopovers ?? [];

  return (
    <div className="flex flex-col h-full">
      {/* Inspector Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5 mb-1.5">
            <span
              className="px-2 py-0.5 text-xs font-bold font-mono rounded-xs whitespace-nowrap shrink-0"
              style={{ backgroundColor: bgColor, color: fgColor }}
            >
              {movement.line?.name || meta.shortCode}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {meta.label}
              {movement.line?.operator?.name ? ` · ${movement.line.operator.name}` : ''}
            </span>
          </div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
            {movement.direction ? `To ${movement.direction}` : 'Active Vehicle'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Back to hubs"
          className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Live Position Telemetry */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Coordinates</div>
            <div className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Heading</div>
            <div className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
              {Math.round(bearing).toString().padStart(3, '0')}°{' '}
              {livePosition?.moving ? '· Moving' : '· Holding'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onCenterVehicle(lat, lng)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Crosshair className="w-3.5 h-3.5" />
          Center
        </button>
      </div>

      {/* Upcoming Stopovers Timeline */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Upcoming Stopovers
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {stopovers.length} stops
          </span>
        </div>

        {stopovers.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            No upcoming stopover timetable reported for this trip segment.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {stopovers.map((stopover, idx) => {
              const targetTime =
                stopover.departure ||
                stopover.arrival ||
                stopover.plannedDeparture ||
                stopover.plannedArrival;
              const plannedTime =
                stopover.plannedDeparture || stopover.plannedArrival;
              const delaySec = stopover.departureDelay ?? stopover.arrivalDelay;
              const delayInfo = formatDelay(delaySec);
              const platform = stopover.departurePlatform || stopover.arrivalPlatform;
              const stopObj = stopover.stop;

              return (
                <button
                  key={`${stopObj.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (stopObj.id && stopObj.name) {
                      onSelectStop(stopObj);
                    }
                  }}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-3 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <MapPin
                        className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-500 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {stopObj.name}
                      </span>
                    </div>
                    <div className="mt-0.5 pl-5.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {platform && <span>Platform {platform}</span>}
                      {platform && <span aria-hidden="true">·</span>}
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
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono text-xs">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {formatClockTime(targetTime)}
                    </div>
                    {plannedTime && targetTime !== plannedTime && (
                      <div className="text-[11px] text-slate-400 line-through">
                        {formatClockTime(plannedTime)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
