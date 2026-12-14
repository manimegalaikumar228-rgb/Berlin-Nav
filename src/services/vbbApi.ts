import {
  RADAR_DURATION_SEC,
  RADAR_FRAMES_COUNT,
  RADAR_MAX_RESULTS,
  VBB_API_BASE,
} from '../constants/transit';
import type {
  DeparturesResponse,
  RadarBounds,
  RadarResponse,
  VbbStop,
} from '../types/transit';

export interface FetchRadarOptions {
  results?: number;
  duration?: number;
  frames?: number;
  polylines?: boolean;
  language?: string;
}

export async function fetchRadarVehicles(
  bounds: RadarBounds,
  options: FetchRadarOptions = {},
  signal?: AbortSignal
): Promise<RadarResponse> {
  const params = new URLSearchParams({
    north: bounds.north.toFixed(5),
    west: bounds.west.toFixed(5),
    south: bounds.south.toFixed(5),
    east: bounds.east.toFixed(5),
    results: String(options.results ?? RADAR_MAX_RESULTS),
    duration: String(options.duration ?? RADAR_DURATION_SEC),
    frames: String(options.frames ?? RADAR_FRAMES_COUNT),
    polylines: String(options.polylines ?? true),
    language: options.language ?? 'en',
  });

  const response = await fetch(`${VBB_API_BASE}/radar?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Radar API returned ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as RadarResponse | RadarResponse['movements'];
  if (Array.isArray(data)) {
    return { movements: data };
  }
  return {
    movements: Array.isArray(data.movements) ? data.movements : [],
    realtimeDataUpdatedAt: data.realtimeDataUpdatedAt,
  };
}

export interface FetchDeparturesOptions {
  duration?: number;
  results?: number;
  language?: string;
}

export async function fetchStopDepartures(
  stopId: string,
  options: FetchDeparturesOptions = {},
  signal?: AbortSignal
): Promise<DeparturesResponse> {
  const params = new URLSearchParams({
    duration: String(options.duration ?? 60),
    results: String(options.results ?? 30),
    language: options.language ?? 'en',
  });

  const response = await fetch(
    `${VBB_API_BASE}/stops/${encodeURIComponent(stopId)}/departures?${params.toString()}`,
    {
      signal,
      headers: { Accept: 'application/json' },
    }
  );

  if (!response.ok) {
    throw new Error(`Departures API returned ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as DeparturesResponse | DeparturesResponse['departures'];
  if (Array.isArray(data)) {
    return { departures: data };
  }
  return {
    departures: Array.isArray(data.departures) ? data.departures : [],
    realtimeDataUpdatedAt: data.realtimeDataUpdatedAt,
  };
}

export async function searchStops(
  query: string,
  signal?: AbortSignal
): Promise<VbbStop[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    query: trimmed,
    stops: 'true',
    addresses: 'false',
    poi: 'false',
    results: '8',
    language: 'en',
  });

  const response = await fetch(`${VBB_API_BASE}/locations?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Locations API returned ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is VbbStop =>
      Boolean(item && item.id && item.name && item.location?.latitude && item.location?.longitude)
  );
}
