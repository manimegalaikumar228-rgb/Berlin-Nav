import type { HubPreset, TransitProduct } from '../types/transit';

export const VBB_API_BASE = 'https://v6.vbb.transport.rest';

export const DEFAULT_CENTER: [number, number] = [52.5208, 13.4095]; // Berlin Alexanderplatz / Mitte
export const DEFAULT_ZOOM = 14;
export const MIN_RADAR_ZOOM = 11;

export const RADAR_POLL_INTERVAL_MS = 14000;
export const RADAR_DURATION_SEC = 30;
export const RADAR_FRAMES_COUNT = 6;
export const RADAR_MAX_RESULTS = 220;
export const DEPARTURES_POLL_INTERVAL_MS = 20000;

export interface ProductMeta {
  key: TransitProduct;
  label: string;
  shortCode: string;
  color: string;
  textColor: string;
}

export const PRODUCT_META: Record<TransitProduct, ProductMeta> = {
  suburban: {
    key: 'suburban',
    label: 'S-Bahn',
    shortCode: 'S',
    color: '#008D4F',
    textColor: '#FFFFFF',
  },
  subway: {
    key: 'subway',
    label: 'U-Bahn',
    shortCode: 'U',
    color: '#115D9E',
    textColor: '#FFFFFF',
  },
  tram: {
    key: 'tram',
    label: 'Tram',
    shortCode: 'M',
    color: '#D82027',
    textColor: '#FFFFFF',
  },
  bus: {
    key: 'bus',
    label: 'Bus',
    shortCode: 'Bus',
    color: '#9C278F',
    textColor: '#FFFFFF',
  },
  regional: {
    key: 'regional',
    label: 'Regional',
    shortCode: 'RE',
    color: '#E30613',
    textColor: '#FFFFFF',
  },
  express: {
    key: 'express',
    label: 'Express',
    shortCode: 'ICE',
    color: '#475569',
    textColor: '#FFFFFF',
  },
  ferry: {
    key: 'ferry',
    label: 'Ferry',
    shortCode: 'F',
    color: '#0080B2',
    textColor: '#FFFFFF',
  },
};

export const FILTERABLE_PRODUCTS: TransitProduct[] = [
  'suburban',
  'subway',
  'tram',
  'bus',
  'regional',
  'ferry',
];

export const BERLIN_HUBS: HubPreset[] = [
  {
    id: '900100003',
    name: 'S+U Alexanderplatz Bhf (Berlin)',
    shortLabel: 'Alexanderplatz',
    latitude: 52.521508,
    longitude: 13.411267,
    zoom: 14,
  },
  {
    id: '900003201',
    name: 'S+U Berlin Hauptbahnhof',
    shortLabel: 'Hauptbahnhof',
    latitude: 52.525607,
    longitude: 13.369072,
    zoom: 14,
  },
  {
    id: '900100001',
    name: 'S+U Friedrichstr. Bhf (Berlin)',
    shortLabel: 'Friedrichstr.',
    latitude: 52.520304,
    longitude: 13.387257,
    zoom: 15,
  },
  {
    id: '900023201',
    name: 'S+U Zoologischer Garten Bhf (Berlin)',
    shortLabel: 'Zoo',
    latitude: 52.506919,
    longitude: 13.332711,
    zoom: 14,
  },
  {
    id: '900120003',
    name: 'S Ostkreuz Bhf (Berlin)',
    shortLabel: 'Ostkreuz',
    latitude: 52.503116,
    longitude: 13.469221,
    zoom: 14,
  },
  {
    id: '900058101',
    name: 'S Südkreuz Bhf (Berlin)',
    shortLabel: 'Südkreuz',
    latitude: 52.475501,
    longitude: 13.365548,
    zoom: 14,
  },
];

export function getProductMeta(product?: string): ProductMeta {
  if (product && product in PRODUCT_META) {
    return PRODUCT_META[product as TransitProduct];
  }
  return PRODUCT_META.regional;
}
