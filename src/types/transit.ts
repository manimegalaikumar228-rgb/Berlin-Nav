export type TransitProduct =
  | 'suburban'
  | 'subway'
  | 'tram'
  | 'bus'
  | 'ferry'
  | 'regional'
  | 'express';

export interface VbbLocation {
  type?: string;
  id?: string;
  latitude: number;
  longitude: number;
}

export interface VbbProductsMap {
  suburban?: boolean;
  subway?: boolean;
  tram?: boolean;
  bus?: boolean;
  ferry?: boolean;
  express?: boolean;
  regional?: boolean;
}

export interface VbbStop {
  type?: string;
  id: string;
  name: string;
  location?: VbbLocation;
  products?: VbbProductsMap;
  station?: {
    id: string;
    name: string;
    location?: VbbLocation;
    products?: VbbProductsMap;
  };
}

export interface VbbLine {
  type?: string;
  id: string;
  fahrtNr?: string | null;
  name: string;
  public?: boolean;
  productName?: string;
  mode?: string;
  product: TransitProduct | string;
  operator?: {
    type?: string;
    id?: string;
    name?: string;
  };
  color?: {
    fg?: string;
    bg?: string;
  };
}

export interface RadarFrame {
  origin?: VbbStop;
  destination?: VbbStop;
  t: number; // milliseconds offset from radar snapshot timestamp
}

export interface RadarPolylineFeature {
  type: 'Feature';
  properties?: Record<string, unknown>;
  geometry: {
    type: 'Point' | 'LineString';
    coordinates: [number, number] | Array<[number, number]>;
  };
}

export interface RadarPolyline {
  type: 'FeatureCollection';
  features: RadarPolylineFeature[];
}

export interface NextStopover {
  stop: VbbStop;
  arrival: string | null;
  plannedArrival: string | null;
  arrivalDelay: number | null;
  arrivalPlatform: string | null;
  departure: string | null;
  plannedDeparture: string | null;
  departureDelay: number | null;
  departurePlatform: string | null;
}

export interface RadarMovement {
  tripId: string;
  direction?: string;
  line: VbbLine;
  location: VbbLocation;
  nextStopovers?: NextStopover[];
  frames?: RadarFrame[];
  polyline?: RadarPolyline;
}

export interface RadarResponse {
  movements: RadarMovement[];
  realtimeDataUpdatedAt?: number;
}

export interface DepartureRemark {
  type?: string;
  code?: string;
  text?: string;
  summary?: string;
}

export interface Departure {
  tripId: string;
  stop: VbbStop;
  when: string | null;
  plannedWhen: string | null;
  delay: number | null; // seconds
  platform: string | null;
  plannedPlatform: string | null;
  prognosisType?: string | null;
  direction: string;
  line: VbbLine;
  remarks?: DepartureRemark[];
}

export interface DeparturesResponse {
  departures: Departure[];
  realtimeDataUpdatedAt?: number;
}

export interface RadarBounds {
  north: number;
  west: number;
  south: number;
  east: number;
}

export interface HubPreset {
  id: string;
  name: string;
  shortLabel: string;
  latitude: number;
  longitude: number;
  zoom?: number;
}

export interface InterpolatedPosition {
  lat: number;
  lng: number;
  bearing: number;
  moving: boolean;
}
