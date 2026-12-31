export interface ScreenPoint {
  x: number;
  y: number;
}

export const THUMBNAIL_MARKER = { width: 80, height: 108 } as const;
const MAX_THUMBNAILS = 4;

/** Edges a thumbnail must stay inside, so it never sits under the search row, the zoom buttons or the cards. */
export interface ThumbnailArea {
  width: number;
  height: number;
}

const TOP_EDGE = 72;
const BOTTOM_EDGE = 230;
const SIDE_EDGE = 4;
const CONTROLS = { width: 64, bottom: 230 };

/**
 * Picks which pins show a picture: in the given order, only where a whole thumbnail fits
 * on screen without covering one already picked. The rest stay plain pins.
 */
export const pickThumbnailPins = <T>(
  candidates: ReadonlyArray<{ item: T; point: ScreenPoint }>,
  area: ThumbnailArea
): Set<T> => {
  const picked: Array<{ item: T; point: ScreenPoint }> = [];
  const { width, height } = THUMBNAIL_MARKER;

  for (const candidate of candidates) {
    if (picked.length === MAX_THUMBNAILS) break;
    const { x, y } = candidate.point;
    const top = y - height;
    const right = x + width / 2;
    if (x - width / 2 < SIDE_EDGE || right > area.width - SIDE_EDGE) continue;
    if (top < TOP_EDGE || y > area.height - BOTTOM_EDGE) continue;
    if (top < CONTROLS.bottom && right > area.width - CONTROLS.width) continue;
    // The anchor is the pin tip, so two thumbnails overlap when both distances are smaller than one box.
    if (picked.some(({ point }) => Math.abs(point.x - x) < width && Math.abs(point.y - y) < height)) continue;
    picked.push(candidate);
  }

  return new Set(picked.map(({ item }) => item));
};
