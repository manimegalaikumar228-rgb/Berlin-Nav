import { List } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { InspectorDrawer } from './components/InspectorDrawer';
import { RadarControls } from './components/RadarControls';
import { TransitMap } from './components/TransitMap';
import {
  DEFAULT_ZOOM,
  FILTERABLE_PRODUCTS,
  MIN_RADAR_ZOOM,
} from './constants/transit';
import { useRadarPolling } from './hooks/useRadarPolling';
import { useStopDepartures } from './hooks/useStopDepartures';
import type {
  HubPreset,
  InterpolatedPosition,
  RadarBounds,
  RadarMovement,
  TransitProduct,
  VbbStop,
} from './types/transit';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [bounds, setBounds] = useState<RadarBounds | null>(null);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);

  const [activeProducts, setActiveProducts] = useState<Set<TransitProduct>>(
    () => new Set(FILTERABLE_PRODUCTS)
  );

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [selectedVehiclePosition, setSelectedVehiclePosition] =
    useState<InterpolatedPosition | null>(null);
  const [selectedStop, setSelectedStop] = useState<VbbStop | null>(null);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const [panTarget, setPanTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const radarEnabled = zoom >= MIN_RADAR_ZOOM;
  const {
    snapshot,
    isLoading: radarLoading,
    error: radarError,
    isPaused,
    togglePause,
    refreshNow,
    secondsUntilNextPoll,
  } = useRadarPolling(bounds, radarEnabled);

  const {
    departures,
    isLoading: departuresLoading,
    error: departuresError,
    lastUpdatedAt: departuresUpdatedAt,
    refresh: refreshDepartures,
  } = useStopDepartures(selectedStop?.id ?? null);

  // Compute live counts per transport product in the current viewport
  const productCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const movement of snapshot.movements) {
      const p = movement.line?.product || 'regional';
      counts[p] = (counts[p] ?? 0) + 1;
    }
    return counts;
  }, [snapshot.movements]);

  const trackedTripIds = useMemo(() => {
    return new Set(snapshot.movements.map((m) => m.tripId));
  }, [snapshot.movements]);

  const selectedVehicle = useMemo(() => {
    if (!selectedTripId) return null;
    return snapshot.movements.find((m) => m.tripId === selectedTripId) ?? null;
  }, [snapshot.movements, selectedTripId]);

  const handleBoundsChange = useCallback((nextBounds: RadarBounds, nextZoom: number) => {
    setBounds(nextBounds);
    setZoom(nextZoom);
  }, []);

  const handleToggleProduct = useCallback((product: TransitProduct) => {
    setActiveProducts((prev) => {
      const next = new Set(prev);
      if (next.has(product)) {
        if (next.size > 1) {
          next.delete(product);
        }
      } else {
        next.add(product);
      }
      return next;
    });
  }, []);

  const handleResetProducts = useCallback(() => {
    setActiveProducts(new Set(FILTERABLE_PRODUCTS));
  }, []);

  const handleSelectVehicle = useCallback((movement: RadarMovement) => {
    setSelectedTripId(movement.tripId);
    setSelectedStop(null);
    setSelectedVehiclePosition({
      lat: movement.location.latitude,
      lng: movement.location.longitude,
      bearing: 0,
      moving: true,
    });
    setIsMobileDrawerOpen(true);
  }, []);

  const handleSelectStop = useCallback((stop: VbbStop) => {
    setSelectedStop(stop);
    setSelectedTripId(null);
    setSelectedVehiclePosition(null);
    setIsMobileDrawerOpen(true);
    if (stop.location?.latitude && stop.location?.longitude) {
      setPanTarget((prev) => ({
        lat: stop.location!.latitude,
        lng: stop.location!.longitude,
        zoom: 15,
        seq: (prev?.seq ?? 0) + 1,
      }));
    }
  }, []);

  const handleSelectHub = useCallback((hub: HubPreset) => {
    setSelectedStop({
      id: hub.id,
      name: hub.name,
      location: { latitude: hub.latitude, longitude: hub.longitude },
    });
    setSelectedTripId(null);
    setSelectedVehiclePosition(null);
    setIsMobileDrawerOpen(true);
    setPanTarget((prev) => ({
      lat: hub.latitude,
      lng: hub.longitude,
      zoom: hub.zoom ?? 14,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleSelectTripOnMap = useCallback(
    (tripId: string) => {
      const match = snapshot.movements.find((m) => m.tripId === tripId);
      if (!match) return;
      setSelectedTripId(match.tripId);
      setSelectedStop(null);
      setPanTarget((prev) => ({
        lat: match.location.latitude,
        lng: match.location.longitude,
        zoom: 15,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [snapshot.movements]
  );

  const handleCenterVehicle = useCallback((lat: number, lng: number) => {
    setPanTarget((prev) => ({
      lat,
      lng,
      zoom: 16,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedTripId(null);
    setSelectedStop(null);
    setSelectedVehiclePosition(null);
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <HeaderBar
        onSelectHub={handleSelectHub}
        selectedStopId={selectedStop?.id ?? null}
        isPaused={isPaused}
        onTogglePause={togglePause}
      />

      <main className="flex-1 min-h-0 flex relative">
        <div className="relative flex-1 min-w-0 h-full">
          <TransitMap
            snapshot={snapshot}
            activeProducts={activeProducts}
            selectedTripId={selectedTripId}
            selectedStop={selectedStop}
            isLoading={radarLoading}
            error={radarError}
            isPaused={isPaused}
            secondsUntilNextPoll={secondsUntilNextPoll}
            theme={theme}
            onToggleTheme={() =>
              setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
            }
            onBoundsChange={handleBoundsChange}
            onSelectVehicle={handleSelectVehicle}
            onSelectStop={handleSelectStop}
            onSelectedPositionTick={setSelectedVehiclePosition}
            onRefreshNow={refreshNow}
            panTarget={panTarget}
          />

          <RadarControls
            activeProducts={activeProducts}
            onToggleProduct={handleToggleProduct}
            onResetProducts={handleResetProducts}
            productCounts={productCounts}
            onSelectStop={handleSelectStop}
          />

          {/* Mobile Drawer Trigger when closed */}
          {!isMobileDrawerOpen && !selectedVehicle && !selectedStop && (
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="md:hidden absolute bottom-14 right-3 z-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-md"
            >
              <List className="w-4 h-4" />
              Hubs
            </button>
          )}
        </div>

        <InspectorDrawer
          selectedVehicle={selectedVehicle}
          selectedVehiclePosition={selectedVehiclePosition}
          selectedStop={selectedStop}
          departures={departures}
          departuresLoading={departuresLoading}
          departuresError={departuresError}
          departuresUpdatedAt={departuresUpdatedAt}
          trackedTripIds={trackedTripIds}
          onRefreshDepartures={refreshDepartures}
          onSelectHub={handleSelectHub}
          onSelectStop={handleSelectStop}
          onSelectTripOnMap={handleSelectTripOnMap}
          onCenterVehicle={handleCenterVehicle}
          onClearSelection={handleClearSelection}
          isMobileOpen={isMobileDrawerOpen}
          onCloseMobile={() => setIsMobileDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
