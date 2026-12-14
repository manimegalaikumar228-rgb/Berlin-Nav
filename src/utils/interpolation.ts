import type { InterpolatedPosition, RadarMovement } from '../types/transit';

export interface TrackKeyframe {
  t: number; // ms offset from snapshot
  lat: number;
  lng: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function computeBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;

  const y = Math.sin(dLng) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLng);

  const theta = Math.atan2(y, x) * RAD_TO_DEG;
  return (theta + 360) % 360;
}

export function extractTrackKeyframes(movement: RadarMovement): TrackKeyframe[] {
  const frames = movement.frames ?? [];
  const features = movement.polyline?.features ?? [];

  const pointCoords: Array<[number, number]> = [];
  for (const feature of features) {
    const geom = feature?.geometry;
    if (!geom) continue;
    if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
      const [lng, lat] = geom.coordinates as [number, number];
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pointCoords.push([lat, lng]);
      }
    } else if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      for (const pair of geom.coordinates as Array<[number, number]>) {
        if (Array.isArray(pair) && pair.length >= 2) {
          const [lng, lat] = pair;
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            pointCoords.push([lat, lng]);
          }
        }
      }
    }
  }

  if (pointCoords.length >= 2 && frames.length === pointCoords.length) {
    return frames.map((frame, index) => ({
      t: Math.max(0, Number(frame.t) || 0),
      lat: pointCoords[index][0],
      lng: pointCoords[index][1],
    }));
  }

  if (pointCoords.length >= 2) {
    const maxT =
      frames.length > 0 ? Math.max(1000, Number(frames[frames.length - 1].t) || 30000) : 30000;
    return pointCoords.map(([lat, lng], idx) => ({
      t: (idx / (pointCoords.length - 1)) * maxT,
      lat,
      lng,
    }));
  }

  return [
    {
      t: 0,
      lat: movement.location.latitude,
      lng: movement.location.longitude,
    },
  ];
}

export function extractPolylineCoordinates(movement: RadarMovement): Array<[number, number]> {
  const keyframes = extractTrackKeyframes(movement);
  const coords: Array<[number, number]> = keyframes.map((k) => [k.lat, k.lng]);

  if (movement.nextStopovers && movement.nextStopovers.length > 0) {
    for (const stopover of movement.nextStopovers) {
      const loc = stopover.stop?.location;
      if (loc && Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude)) {
        const last = coords[coords.length - 1];
        if (!last || Math.abs(last[0] - loc.latitude) > 1e-5 || Math.abs(last[1] - loc.longitude) > 1e-5) {
          coords.push([loc.latitude, loc.longitude]);
        }
      }
    }
  }

  return coords;
}

export function interpolateKeyframes(
  keyframes: TrackKeyframe[],
  elapsedMs: number,
  fallbackNextLocation?: { latitude: number; longitude: number } | null
): InterpolatedPosition {
  if (keyframes.length === 0) {
    return { lat: 52.5208, lng: 13.4095, bearing: 0, moving: false };
  }

  if (keyframes.length === 1) {
    const only = keyframes[0];
    const bearing = fallbackNextLocation
      ? computeBearing(
          only.lat,
          only.lng,
          fallbackNextLocation.latitude,
          fallbackNextLocation.longitude
        )
      : 0;
    return { lat: only.lat, lng: only.lng, bearing, moving: false };
  }

  const clampedT = Math.max(0, Math.min(elapsedMs, keyframes[keyframes.length - 1].t));

  let segmentIndex = 0;
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (clampedT >= keyframes[i].t && clampedT <= keyframes[i + 1].t) {
      segmentIndex = i;
      break;
    }
    if (clampedT > keyframes[i + 1].t) {
      segmentIndex = i;
    }
  }

  const k0 = keyframes[segmentIndex];
  const k1 = keyframes[Math.min(segmentIndex + 1, keyframes.length - 1)];
  const dt = k1.t - k0.t;
  const alpha = dt > 0 ? Math.max(0, Math.min(1, (clampedT - k0.t) / dt)) : 0;

  const lat = k0.lat + (k1.lat - k0.lat) * alpha;
  const lng = k0.lng + (k1.lng - k0.lng) * alpha;

  const segmentDistSq = (k1.lat - k0.lat) ** 2 + (k1.lng - k0.lng) ** 2;
  const moving = segmentDistSq > 1e-11 && elapsedMs <= keyframes[keyframes.length - 1].t;

  let bearing = 0;
  if (segmentDistSq > 1e-11) {
    bearing = computeBearing(k0.lat, k0.lng, k1.lat, k1.lng);
  } else {
    // Scan entire keyframe list for non-zero motion vector so bearing stays aligned at stops
    for (let i = 0; i < keyframes.length - 1; i++) {
      const a = keyframes[i];
      const b = keyframes[i + 1];
      if ((b.lat - a.lat) ** 2 + (b.lng - a.lng) ** 2 > 1e-11) {
        bearing = computeBearing(a.lat, a.lng, b.lat, b.lng);
        break;
      }
    }
    if (bearing === 0 && fallbackNextLocation) {
      const dist =
        (fallbackNextLocation.latitude - lat) ** 2 +
        (fallbackNextLocation.longitude - lng) ** 2;
      if (dist > 1e-10) {
        bearing = computeBearing(
          lat,
          lng,
          fallbackNextLocation.latitude,
          fallbackNextLocation.longitude
        );
      }
    }
  }

  return { lat, lng, bearing, moving };
}

export function formatClockTime(iso: string | null | undefined): string {
  if (!iso) return '--:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatRelativeMinutes(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return '—';
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return '—';
  const diffMin = Math.round((target - nowMs) / 60000);
  if (diffMin <= 0) return 'Now';
  if (diffMin === 1) return '1 min';
  return `${diffMin} min`;
}

export interface DelayDisplay {
  label: string;
  tone: 'ontime' | 'minor' | 'major' | 'early' | 'unknown';
}

export function formatDelay(delaySeconds: number | null | undefined): DelayDisplay {
  if (delaySeconds === null || delaySeconds === undefined) {
    return { label: 'Scheduled', tone: 'unknown' };
  }
  const mins = Math.round(delaySeconds / 60);
  if (mins === 0) {
    return { label: 'On time', tone: 'ontime' };
  }
  if (mins < 0) {
    return { label: `${mins} min`, tone: 'early' };
  }
  if (mins >= 5) {
    return { label: `+${mins} min`, tone: 'major' };
  }
  return { label: `+${mins} min`, tone: 'minor' };
}
