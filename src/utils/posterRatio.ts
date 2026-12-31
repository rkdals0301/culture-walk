/** Height over width of a standard Korean event poster (A series paper). */
export const POSTER_RATIO = 1.41;

/** How far a picture may differ from its frame and still be cropped to fill it. */
const CROP_TOLERANCE = 0.1;

export const isSmallCrop = (imageRatio: number, frameRatio: number) =>
  Math.abs(imageRatio / frameRatio - 1) <= CROP_TOLERANCE;

/** Past this height over width, fitting the whole picture on screen leaves its text too small. */
const TALL_RATIO = 2.5;

/** Long information sheets are read by scrolling rather than fitted to the screen. */
export const isTallImage = (imageRatio: number) => imageRatio > TALL_RATIO;

// Filled only in the browser, so a detail page opened from a list can size itself before loading.
const imageRatios = new Map<string, number>();

export const rememberImageRatio = (src: string, ratio: number) => {
  imageRatios.set(src, ratio);
};

export const recallImageRatio = (src: string) => imageRatios.get(src);
