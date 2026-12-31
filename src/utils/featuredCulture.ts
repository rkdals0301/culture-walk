import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { type GeoPoint, calculateDistanceMeters } from '@/utils/geo';

interface FeaturableCulture extends GeoPoint {
  startDate: Date | string;
  endDate: Date | string;
  mainImage: string;
}

/**
 * The one event worth calling out: it has a poster and closes within a few days.
 * The nearest such event when the visitor's location is known, otherwise the first in the list.
 */
export const pickFeaturedCulture = <T extends FeaturableCulture>(
  cultures: readonly T[],
  currentLocation: GeoPoint | null,
  now: Date = new Date()
): T | null => {
  const closing = cultures.filter(
    culture =>
      Boolean(culture.mainImage?.trim()) &&
      !culture.mainImage.includes('/assets/images/logo') &&
      getCultureTimingStatus(culture.startDate, culture.endDate, now)?.variant === 'urgent'
  );
  if (closing.length === 0) return null;
  if (!currentLocation) return closing[0];

  return closing.reduce((nearest, culture) =>
    calculateDistanceMeters(currentLocation, culture) < calculateDistanceMeters(currentLocation, nearest) ? culture : nearest
  );
};
