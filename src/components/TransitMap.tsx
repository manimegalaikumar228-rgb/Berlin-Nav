import L from 'leaflet';
import {
  Compass,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BERLIN_HUBS,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  MIN_RADAR_ZOOM,
  getProductMeta,
} from '../constants/transit';
import type { RadarSnapshot } from '../hooks/useRadarPolling';
import type {
  InterpolatedPosition,
  RadarBounds,
  RadarMovement,
  TransitProduct,
  VbbStop,
} from '../types/transit';
import {
  type TrackKeyframe,
  extractPolylineCoordinates,
  extractTrackKeyframes,
  interpolateKeyframes,
} from '../utils/interpolation';

interface TransitMapProps {
  snapshot: RadarSnapshot;
  activeProducts: Set<TransitProduct>;
  selectedTripId: string | null;
  selectedStop: VbbStop | null;
  isLoading: boolean;
  error: string | null;
  isPaused: boolean;
  secondsUntilNextPoll: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onBoundsChange: (bounds: RadarBounds, zoom: number) => void;
  onSelectVehicle: (movement: RadarMovement) => void;
  onSelectStop: (stop: VbbStop) => void;
  onSelectedPositionTick: (pos: InterpolatedPosition | null) => void;
  onRefreshNow: () => void;
  panTarget: { lat: number; lng: number; zoom?: number; seq: number } | null;
}

interface VehicleMarkerEntry {
  marker: L.Marker;
  movement: RadarMovement;
  keyframes: TrackKeyframe[];
  currentLat: number;
  currentLng: number;
  currentBearing: number;
  wasSelected: boolean;
  blendFromLat: number | null;
  blendFromLng: number | null;
  blendStartAt: number;
}

const POLL_CROSSFADE_MS = 350;

const TILE_URLS = {
  dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildVehicleIcon(
  movement: RadarMovement,
  isSelected: boolean,
  bearing: number
): L.DivIcon {
  const meta = getProductMeta(movement.line?.product);
  const bg = movement.line?.color?.bg || meta.color;
  const fg = movement.line?.color?.fg || meta.textColor;
  const lineLabel = escapeHtml(movement.line?.name || meta.shortCode);

  const ringStyle = isSelected
    ? 'box-shadow: 0 0 0 2.5px #38bdf8, 0 4px 12px rgba(0,0,0,0.45); transform: scale(1.12);'
    : 'box-shadow: 0 2px 6px rgba(0,0,0,0.42);';

  const html = `
    <div class="vbb-vehicle-marker" style="display:inline-flex;align-items:center;gap:3px;padding:2px 6px;border-radius:4px;background:${bg};color:${fg};font-family:'JetBrains Mono',monospace;font-size:10.5px;font-weight:700;line-height:1.1;border:1px solid rgba(255,255,255,0.28);white-space:nowrap;${ringStyle}">
      <span>${lineLabel}</span>
      <svg data-bearing-el="true" width="9" height="9" viewBox="0 0 12 12" style="display:block;flex-shrink:0;transform:rotate(${Math.round(bearing)}deg);transform-origin:center center;" aria-hidden="true">
        <path d="M6 1.2L10.2 10.2L6 8.1L1.8 10.2Z" fill="currentColor" />
      </svg>
    </div>
  `;

  return L.divIcon({
    className: 'vbb-vehicle-div-icon',
    html,
    iconSize: [0, 0],
    iconAnchor: [20, 11],
  });
}

function buildStopIcon(label: string, isSelected: boolean): L.DivIcon {
  const safeLabel = escapeHtml(label);
  const dotBg = isSelected ? '#0284c7' : '#0f172a';
  const border = isSelected ? '#7dd3fc' : '#cbd5e1';

  return L.divIcon({
    className: 'vbb-stop-div-icon',
    html: `
      <div style="display:inline-flex;align-items:center;gap:5px;transform:translate(-6px,-6px);pointer-events:auto;">
        <span style="width:11px;height:11px;border-radius:9999px;background:${dotBg};border:2px solid ${border};box-shadow:0 1px 4px rgba(0,0,0,0.45);display:block;flex-shrink:0;"></span>
        <span style="padding:1px 5px;border-radius:4px;background:rgba(15,23,42,0.86);color:#f1f5f9;font-family:'DM Sans',sans-serif;font-size:10.5px;font-weight:600;white-space:nowrap;border:1px solid rgba(148,163,184,0.28);">${safeLabel}</span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function getBoundsObject(map: L.Map): RadarBounds {
  const b = map.getBounds();
  return {
    north: b.getNorth(),
    west: b.getWest(),
    south: b.getSouth(),
    east: b.getEast(),
  };
}

export function TransitMap({
  snapshot,
  activeProducts,
  selectedTripId,
  selectedStop,
  isLoading,
  error,
  isPaused,
  secondsUntilNextPoll,
  theme,
  onToggleTheme,
  onBoundsChange,
  onSelectVehicle,
  onSelectStop,
  onSelectedPositionTick,
  onRefreshNow,
  panTarget,
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const vehicleLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const hubLayerRef = useRef<L.LayerGroup | null>(null);

  const markerMapRef = useRef<Map<string, VehicleMarkerEntry>>(new Map());
  const snapshotRef = useRef<RadarSnapshot>(snapshot);
  const selectedTripIdRef = useRef<string | null>(selectedTripId);
  const isPausedRef = useRef<boolean>(isPaused);
  const onSelectVehicleRef = useRef(onSelectVehicle);
  const onSelectStopRef = useRef(onSelectStop);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const onSelectedPositionTickRef = useRef(onSelectedPositionTick);

  const [zoomLevel, setZoomLevel] = useState(DEFAULT_ZOOM);

  snapshotRef.current = snapshot;
  selectedTripIdRef.current = selectedTripId;
  isPausedRef.current = isPaused;
  onSelectVehicleRef.current = onSelectVehicle;
  onSelectStopRef.current = onSelectStop;
  onBoundsChangeRef.current = onBoundsChange;
  onSelectedPositionTickRef.current = onSelectedPositionTick;

  const filteredMovements = useMemo(() => {
    return snapshot.movements.filter((m) =>
      activeProducts.has((m.line?.product as TransitProduct) || 'regional')
    );
  }, [snapshot.movements, activeProducts]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      preferCanvas: true,
    });

    const tileLayer = L.tileLayer(TILE_URLS[theme], {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    const routeLayer = L.layerGroup().addTo(map);
    const hubLayer = L.layerGroup().addTo(map);
    const vehicleLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    routeLayerRef.current = routeLayer;
    hubLayerRef.current = hubLayer;
    vehicleLayerRef.current = vehicleLayer;

    let moveDebounce: number | null = null;
    const emitBounds = () => {
      if (moveDebounce !== null) {
        window.clearTimeout(moveDebounce);
      }
      moveDebounce = window.setTimeout(() => {
        const currentZoom = map.getZoom();
        setZoomLevel(currentZoom);
        onBoundsChangeRef.current(getBoundsObject(map), currentZoom);
      }, 240);
    };

    map.on('moveend', emitBounds);
    map.on('zoomend', emitBounds);

    // Emit initial bounds right away
    setZoomLevel(map.getZoom());
    onBoundsChangeRef.current(getBoundsObject(map), map.getZoom());

    return () => {
      if (moveDebounce !== null) window.clearTimeout(moveDebounce);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      routeLayerRef.current = null;
      hubLayerRef.current = null;
      vehicleLayerRef.current = null;
      markerMapRef.current.clear();
    };
  }, []);

  // Switch tile theme cleanly
  useEffect(() => {
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(TILE_URLS[theme]);
    }
  }, [theme]);

  // Pan/fly map when panTarget updates
  useEffect(() => {
    if (!panTarget || !mapRef.current) return;
    mapRef.current.flyTo(
      [panTarget.lat, panTarget.lng],
      panTarget.zoom ?? Math.max(mapRef.current.getZoom(), 14),
      { duration: 0.55 }
    );
  }, [panTarget]);

  // Render major hub markers & selected stop marker
  useEffect(() => {
    const layer = hubLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const hubIds = new Set(BERLIN_HUBS.map((h) => h.id));

    for (const hub of BERLIN_HUBS) {
      const isSelected = selectedStop?.id === hub.id;
      const marker = L.marker([hub.latitude, hub.longitude], {
        icon: buildStopIcon(hub.shortLabel, isSelected),
        zIndexOffset: isSelected ? 400 : 100,
      });
      marker.on('click', () => {
        onSelectStopRef.current({
          id: hub.id,
          name: hub.name,
          location: { latitude: hub.latitude, longitude: hub.longitude },
        });
      });
      marker.addTo(layer);
    }

    if (
      selectedStop &&
      !hubIds.has(selectedStop.id) &&
      selectedStop.location?.latitude &&
      selectedStop.location?.longitude
    ) {
      const marker = L.marker(
        [selectedStop.location.latitude, selectedStop.location.longitude],
        {
          icon: buildStopIcon(selectedStop.name, true),
          zIndexOffset: 450,
        }
      );
      marker.on('click', () => onSelectStopRef.current(selectedStop));
      marker.addTo(layer);
    }
  }, [selectedStop]);

  // Render selected vehicle's trajectory polyline and upcoming stopovers
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (!selectedTripId) return;
    const selected = filteredMovements.find((m) => m.tripId === selectedTripId);
    if (!selected) return;

    const meta = getProductMeta(selected.line?.product);
    const strokeColor = selected.line?.color?.bg || meta.color;
    const coords = extractPolylineCoordinates(selected);

    if (coords.length >= 2) {
      L.polyline(coords, {
        color: strokeColor,
        weight: 4,
        opacity: 0.78,
        dashArray: '6 5',
      }).addTo(layer);
    }

    for (const stopover of selected.nextStopovers ?? []) {
      const loc = stopover.stop?.location;
      if (!loc) continue;
      const circle = L.circleMarker([loc.latitude, loc.longitude], {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: strokeColor,
        fillOpacity: 1,
      });
      circle.bindTooltip(escapeHtml(stopover.stop.name), {
        direction: 'top',
        offset: [0, -6],
        className: 'vbb-tooltip',
      });
      circle.on('click', () => onSelectStopRef.current(stopover.stop));
      circle.addTo(layer);
    }
  }, [selectedTripId, filteredMovements]);

  // Reconcile vehicle markers whenever filteredMovements or selectedTripId changes
  useEffect(() => {
    const layer = vehicleLayerRef.current;
    if (!layer) return;

    const nowPerf = performance.now();
    const elapsedMs = Math.max(0, nowPerf - snapshot.fetchedAt);
    const nextIds = new Set(filteredMovements.map((m) => m.tripId));
    const currentMap = markerMapRef.current;

    // Remove stale vehicles
    for (const [tripId, entry] of currentMap.entries()) {
      if (!nextIds.has(tripId)) {
        layer.removeLayer(entry.marker);
        currentMap.delete(tripId);
      }
    }

    // Add or update vehicles
    for (const movement of filteredMovements) {
      const keyframes = extractTrackKeyframes(movement);
      const nextStopLoc = movement.nextStopovers?.[0]?.stop?.location ?? null;
      const initialPos = interpolateKeyframes(keyframes, elapsedMs, nextStopLoc);
      const isSelected = movement.tripId === selectedTripId;
      const existing = currentMap.get(movement.tripId);

      if (existing) {
        const selectionChanged = existing.wasSelected !== isSelected;

        existing.movement = movement;
        existing.keyframes = keyframes;
        existing.wasSelected = isSelected;
        existing.blendFromLat = existing.currentLat;
        existing.blendFromLng = existing.currentLng;
        existing.blendStartAt = nowPerf;
        existing.marker.setZIndexOffset(isSelected ? 1000 : 250);

        if (selectionChanged) {
          existing.marker.setIcon(
            buildVehicleIcon(movement, isSelected, existing.currentBearing)
          );
        }
      } else {
        const marker = L.marker([initialPos.lat, initialPos.lng], {
          icon: buildVehicleIcon(movement, isSelected, initialPos.bearing),
          zIndexOffset: isSelected ? 1000 : 250,
        });

        const tooltipText = movement.direction
          ? `${escapeHtml(movement.line?.name || '')} → ${escapeHtml(movement.direction)}`
          : escapeHtml(movement.line?.name || 'Transit');

        marker.bindTooltip(tooltipText, {
          direction: 'top',
          offset: [0, -10],
          className: 'vbb-tooltip',
        });

        marker.on('click', () => {
          const latest = currentMap.get(movement.tripId)?.movement ?? movement;
          onSelectVehicleRef.current(latest);
        });

        marker.addTo(layer);

        currentMap.set(movement.tripId, {
          marker,
          movement,
          keyframes,
          currentLat: initialPos.lat,
          currentLng: initialPos.lng,
          currentBearing: initialPos.bearing,
          wasSelected: isSelected,
          blendFromLat: null,
          blendFromLng: null,
          blendStartAt: 0,
        });
      }
    }
  }, [filteredMovements, selectedTripId, snapshot.fetchedAt]);

  // 60fps requestAnimationFrame marker interpolation loop
  useEffect(() => {
    let rafId = 0;
    let lastInspectorTick = 0;

    const step = (nowPerf: number) => {
      if (!isPausedRef.current) {
        const elapsedMs = Math.max(0, nowPerf - snapshotRef.current.fetchedAt);
        const activeSelectedId = selectedTripIdRef.current;

        for (const [tripId, entry] of markerMapRef.current.entries()) {
          const nextStopLoc = entry.movement.nextStopovers?.[0]?.stop?.location ?? null;
          const pos = interpolateKeyframes(entry.keyframes, elapsedMs, nextStopLoc);

          let lat = pos.lat;
          let lng = pos.lng;

          // Smooth 350ms crossfade after each radar poll so markers never jump
          if (entry.blendFromLat !== null && entry.blendFromLng !== null) {
            const blendAge = nowPerf - entry.blendStartAt;
            if (blendAge < POLL_CROSSFADE_MS) {
              const t = blendAge / POLL_CROSSFADE_MS;
              const eased = 1 - (1 - t) * (1 - t);
              lat = entry.blendFromLat + (lat - entry.blendFromLat) * eased;
              lng = entry.blendFromLng + (lng - entry.blendFromLng) * eased;
            } else {
              entry.blendFromLat = null;
              entry.blendFromLng = null;
            }
          }

          entry.currentLat = lat;
          entry.currentLng = lng;
          entry.currentBearing = pos.bearing;
          entry.marker.setLatLng([lat, lng]);

          const el = entry.marker.getElement();
          if (el) {
            const arrow = el.querySelector<SVGElement>('[data-bearing-el="true"]');
            if (arrow) {
              arrow.style.transform = `rotate(${Math.round(pos.bearing)}deg)`;
            }
          }

          if (tripId === activeSelectedId && nowPerf - lastInspectorTick > 250) {
            lastInspectorTick = nowPerf;
            onSelectedPositionTickRef.current({
              lat,
              lng,
              bearing: pos.bearing,
              moving: pos.moving,
            });
          }
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const lastSyncLabel = new Date(snapshot.wallClockAt).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const zoomTooLow = zoomLevel < MIN_RADAR_ZOOM;

  return (
    <div className="relative flex-1 h-full w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
      <div ref={containerRef} className="w-full h-full" />

      {/* Zoom Hint Banner */}
      {zoomTooLow && (
        <div className="pointer-events-auto absolute top-28 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/95 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200 text-xs font-medium shadow-md flex items-center gap-3">
          <span>Zoom in closer to Berlin (zoom {MIN_RADAR_ZOOM}+) for live vehicle radar</span>
          <button
            type="button"
            onClick={() => mapRef.current?.setZoom(DEFAULT_ZOOM)}
            className="px-2.5 py-1 rounded bg-amber-600 text-white hover:bg-amber-500 font-semibold whitespace-nowrap"
          >
            Zoom In
          </button>
        </div>
      )}

      {/* API Error Toast */}
      {error && (
        <div className="pointer-events-auto absolute bottom-14 left-3 z-10 max-w-sm px-3.5 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white/95 dark:bg-slate-900/95 text-xs text-rose-700 dark:text-rose-300 shadow-lg flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefreshNow}
            className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-500 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bottom-Left Compact Radar Telemetry Strip */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-10 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md text-xs text-slate-700 dark:text-slate-300 shadow-sm flex items-center gap-2.5 font-mono">
        <span className="font-semibold text-slate-900 dark:text-white">
          {filteredMovements.length} vehicles
        </span>
        <span className="text-slate-400" aria-hidden="true">·</span>
        <span>{isPaused ? 'Paused' : '60fps'}</span>
        <span className="hidden sm:inline text-slate-400" aria-hidden="true">·</span>
        <span className="hidden sm:inline">Synced {lastSyncLabel}</span>
        {!isPaused && (
          <>
            <span className="hidden md:inline text-slate-400" aria-hidden="true">·</span>
            <span className="hidden md:inline text-slate-500 dark:text-slate-400">
              {isLoading ? 'Updating...' : `Next ${secondsUntilNextPoll}s`}
            </span>
          </>
        )}
      </div>

      {/* Bottom-Right Map Controls */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
        <div className="flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-10 h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => mapRef.current?.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 0.6 })}
          aria-label="Center on central Berlin"
          title="Center on central Berlin"
          className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-colors"
        >
          <Compass className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onRefreshNow}
          disabled={isLoading}
          aria-label="Refresh radar now"
          title="Refresh radar now"
          className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light map' : 'Switch to dark map'}
          title={theme === 'dark' ? 'Switch to light map' : 'Switch to dark map'}
          className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
