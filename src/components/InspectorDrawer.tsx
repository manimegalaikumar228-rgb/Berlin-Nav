import { ArrowRight, Compass, X } from 'lucide-react';
import { BERLIN_HUBS } from '../constants/transit';
import type {
  Departure,
  HubPreset,
  InterpolatedPosition,
  RadarMovement,
  VbbStop,
} from '../types/transit';
import { DeparturesPanel } from './DeparturesPanel';
import { VehicleInspector } from './VehicleInspector';

interface InspectorDrawerProps {
  selectedVehicle: RadarMovement | null;
  selectedVehiclePosition: InterpolatedPosition | null;
  selectedStop: VbbStop | null;
  departures: Departure[];
  departuresLoading: boolean;
  departuresError: string | null;
  departuresUpdatedAt: number | null;
  trackedTripIds: Set<string>;
  onRefreshDepartures: () => void;
  onSelectHub: (hub: HubPreset) => void;
  onSelectStop: (stop: VbbStop) => void;
  onSelectTripOnMap: (tripId: string) => void;
  onCenterVehicle: (lat: number, lng: number) => void;
  onClearSelection: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function InspectorDrawer({
  selectedVehicle,
  selectedVehiclePosition,
  selectedStop,
  departures,
  departuresLoading,
  departuresError,
  departuresUpdatedAt,
  trackedTripIds,
  onRefreshDepartures,
  onSelectHub,
  onSelectStop,
  onSelectTripOnMap,
  onCenterVehicle,
  onClearSelection,
  isMobileOpen,
  onCloseMobile,
}: InspectorDrawerProps) {
  const hasSelection = Boolean(selectedVehicle || selectedStop);

  return (
    <aside
      aria-label="Transit inspector"
      className={`fixed inset-x-0 bottom-0 h-[62vh] md:static md:h-auto md:w-[390px] lg:w-[420px] shrink-0 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 z-30 flex flex-col transition-transform duration-200 ${
        isMobileOpen || hasSelection
          ? 'translate-y-0'
          : 'translate-y-full md:translate-y-0'
      }`}
    >
      {/* Mobile Close Handle Bar */}
      <div className="md:hidden flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {selectedVehicle
            ? 'Vehicle Telemetry'
            : selectedStop
              ? 'Station Departures'
              : 'Berlin Transit Hubs'}
        </span>
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            if (hasSelection) onClearSelection();
          }}
          aria-label="Close panel"
          className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {selectedVehicle ? (
        <VehicleInspector
          movement={selectedVehicle}
          livePosition={selectedVehiclePosition}
          onCenterVehicle={onCenterVehicle}
          onSelectStop={onSelectStop}
          onClose={onClearSelection}
        />
      ) : selectedStop ? (
        <DeparturesPanel
          stop={selectedStop}
          departures={departures}
          isLoading={departuresLoading}
          error={departuresError}
          lastUpdatedAt={departuresUpdatedAt}
          onRefresh={onRefreshDepartures}
          onClose={onClearSelection}
          onSelectTripOnMap={onSelectTripOnMap}
          trackedTripIds={trackedTripIds}
        />
      ) : (
        <div className="flex flex-col h-full overflow-y-auto p-5">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Station Departures & Vehicle Telemetry
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Click any moving train, tram, bus, or ferry on the radar to inspect its upcoming stops, or choose a Berlin hub below for live departures.
            </p>
          </div>

          <div className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Major Berlin Hubs
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-y border-slate-200 dark:border-slate-800">
            {BERLIN_HUBS.map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => onSelectHub(hub)}
                className="w-full py-3 px-1 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {hub.shortLabel}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {hub.name}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <Compass className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Vehicle coordinates interpolate at 60fps across VBB HAFAS frame polylines and refresh automatically as you pan or zoom across Berlin and Brandenburg.
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
