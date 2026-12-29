declare namespace kakao.maps {
  class LatLng {
    constructor(lat: number, lng: number);
    getLat(): number;
    getLng(): number;
  }

  class Size {
    constructor(width: number, height: number);
  }

  class LatLngBounds {
    constructor();
    extend(position: LatLng): void;
    getSouthWest(): LatLng;
    getNorthEast(): LatLng;
  }

  interface MapOptions {
    center: LatLng;
    level: number;
    draggable?: boolean;
    disableDoubleClick?: boolean;
    disableDoubleClickZoom?: boolean;
  }

  class Map {
    getProjection(): { containerPointFromCoords(position: LatLng): { x: number; y: number } };
    constructor(container: HTMLElement, options: MapOptions);
    getCenter(): LatLng;
    getLevel(): number;
    getBounds(): LatLngBounds;
    setLevel(level: number): void;
    setCenter(position: LatLng): void;
    setBounds(
      bounds: LatLngBounds,
      paddingTop?: number,
      paddingRight?: number,
      paddingBottom?: number,
      paddingLeft?: number
    ): void;
    panTo(position: LatLng): void;
    setDraggable(draggable: boolean): void;
    setZoomable(zoomable: boolean): void;
    relayout(): void;
  }

  class MarkerImage {
    constructor(src: string, size: Size);
  }

  interface MarkerOptions {
    map?: Map | null;
    title?: string;
    position: LatLng;
    image?: MarkerImage;
    zIndex?: number;
    clickable?: boolean;
  }

  class Marker {
    constructor(options: MarkerOptions);
    setMap(map: Map | null): void;
  }

  interface CustomOverlayOptions {
    map?: Map | null;
    position: LatLng;
    content: HTMLElement | string;
    xAnchor?: number;
    yAnchor?: number;
    zIndex?: number;
    clickable?: boolean;
  }

  class CustomOverlay {
    constructor(options: CustomOverlayOptions);
    setMap(map: Map | null): void;
  }

  interface MarkerClustererOptions {
    map: Map;
    averageCenter?: boolean;
    minLevel?: number;
    gridSize?: number;
    minClusterSize?: number;
    disableClickZoom?: boolean;
    styles?: Array<Record<string, string>>;
    calculator?: number[] | ((size: number) => number);
    texts?: string[] | ((size: number) => string);
  }

  class MarkerClusterer {
    constructor(options: MarkerClustererOptions);
    addMarkers(markers: Marker[]): void;
    clear(): void;
    setMap(map: Map | null): void;
  }

  namespace event {
    function addListener(target: Map | Marker, type: string, handler: () => void): void;
    function removeListener(target: Map | Marker, type: string, handler: () => void): void;
  }

  function load(callback: () => void): void;
}

interface Window {
  kakao?: {
    maps: typeof kakao.maps;
  };
}
