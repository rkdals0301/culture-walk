export interface MapLibreLngLat {
  lat: number;
  lng: number;
}

export interface MapLibreLngLatBounds {
  getSouthWest: () => MapLibreLngLat;
  getNorthEast: () => MapLibreLngLat;
  extend: (lngLat: [number, number]) => MapLibreLngLatBounds;
}

export interface MapLibreStyleLayer {
  id: string;
  type: string;
  layout?: Record<string, unknown>;
}

export interface MapLibreMapInstance {
  setCenter: (center: [number, number]) => void;
  getCenter: () => MapLibreLngLat;
  setZoom: (zoom: number) => void;
  getZoom: () => number;
  easeTo: (options: { center?: [number, number]; zoom?: number; duration?: number }) => void;
  getBounds: () => MapLibreLngLatBounds;
  project: (lngLat: [number, number]) => { x: number; y: number };
  resize: () => void;
  setStyle: (style: string) => void;
  getStyle?: () => { layers?: MapLibreStyleLayer[] } | undefined;
  setLayoutProperty: (layerId: string, name: string, value: unknown) => void;
  on: (type: string, listener: (...args: unknown[]) => void) => void;
  off: (type: string, listener: (...args: unknown[]) => void) => void;
  remove: () => void;
}

export interface MapLibreMarkerInstance {
  setLngLat: (lngLat: [number, number]) => MapLibreMarkerInstance;
  addTo: (map: MapLibreMapInstance) => MapLibreMarkerInstance;
  remove: () => void;
  getElement: () => HTMLElement;
}

export interface MapLibreApi {
  Map: new (options: {
    container: HTMLElement;
    style: string;
    center: [number, number];
    zoom: number;
    minZoom?: number;
    maxZoom?: number;
    attributionControl?: false | { compact?: boolean };
  }) => MapLibreMapInstance;
  Marker: new (options?: {
    element?: HTMLElement;
    anchor?:
      | 'center'
      | 'top'
      | 'bottom'
      | 'left'
      | 'right'
      | 'top-left'
      | 'top-right'
      | 'bottom-left'
      | 'bottom-right';
    offset?: [number, number];
  }) => MapLibreMarkerInstance;
  LngLatBounds: new () => MapLibreLngLatBounds;
}

declare global {
  interface Window {
    maplibregl?: MapLibreApi;
  }
}
