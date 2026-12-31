'use client';

import CultureImageFallback from '@/components/Common/CultureImageFallback';
import PosterImage from '@/components/Common/PosterImage';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureListItem } from '@/types/culture';
import { sortCulturesByDistance } from '@/utils/cultureSort';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { getKakaoDirectionsUrl } from '@/utils/directions';
import { type GeoPoint, calculateDistanceMeters, formatDistance } from '@/utils/geo';

import { useEffect, useMemo, useRef, useState } from 'react';

import { ArrowUpRight } from 'lucide-react';

/** Enough to flip through. The list behind "show events" has the rest. */
const MAX_CARDS = 30;

interface MapCardRailProps {
  cultures: FormattedCultureListItem[];
  currentLocation: GeoPoint | null;
  focusedId: number | null;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
}

const MapCard = ({
  culture,
  currentLocation,
  isFocused,
  onOpenCulture,
}: {
  culture: FormattedCultureListItem;
  currentLocation: GeoPoint | null;
  isFocused: boolean;
  onOpenCulture: (culture: FormattedCultureListItem) => void;
}) => {
  const { locale, t } = useI18n();
  const [imageFailed, setImageFailed] = useState(false);
  const timing = getCultureTimingStatus(culture.startDate, culture.endDate, new Date(), locale);
  const distance = currentLocation
    ? formatDistance(calculateDistanceMeters(currentLocation, { lat: culture.lat, lng: culture.lng }))
    : null;
  const hasImage = Boolean(culture.mainImage?.trim()) && !imageFailed && !culture.mainImage.includes('/assets/images/logo');

  return (
    <li className='map-card' data-culture-id={culture.id} data-focused={isFocused || undefined}>
      <button type='button' className='map-card-main' onClick={() => onOpenCulture(culture)}>
        <span className='map-card-art'>
          {hasImage ? (
            <PosterImage src={culture.mainImage} alt='' sizes='64px' quality={65} onError={() => setImageFailed(true)} />
          ) : (
            <CultureImageFallback title={culture.title} classification={culture.classification} decorative />
          )}
        </span>
        <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <strong className='truncate text-sm font-extrabold'>{culture.title}</strong>
          <span className='truncate text-xs text-[var(--color-text-secondary)]'>
            {timing?.variant === 'urgent' && (
              <em className='mr-1 font-bold not-italic text-[var(--color-accent-text)]'>{timing.text}</em>
            )}
            {culture.place}
          </span>
          <span className='truncate text-xs text-[var(--color-text-secondary)]'>
            {distance && (
              <b className='mr-1 font-bold text-[var(--color-text-primary)]'>{t(`${distance} 앞`, `${distance} away`)}</b>
            )}
            {culture.useFee || culture.displayPrice}
          </span>
        </span>
      </button>
      <a
        href={getKakaoDirectionsUrl(culture.original?.title ?? culture.title, culture)}
        target='_blank'
        rel='noreferrer'
        className='map-card-route'
        aria-label={t(`${culture.title} 길찾기`, `Directions to ${culture.title}`)}
      >
        <span>
          {t('길찾기', 'Directions')}
          <ArrowUpRight aria-hidden='true' className='size-3.5' />
        </span>
      </a>
    </li>
  );
};

const MapCardRail = ({ cultures, currentLocation, focusedId, onOpenCulture }: MapCardRailProps) => {
  const { t } = useI18n();
  const railRef = useRef<HTMLUListElement>(null);
  const cards = useMemo(() => {
    const ordered = currentLocation ? sortCulturesByDistance(cultures, currentLocation) : cultures;
    const first = ordered.slice(0, MAX_CARDS);
    const focused = ordered.find(culture => culture.id === focusedId);
    return focused && !first.includes(focused) ? [focused, ...first] : first;
  }, [cultures, currentLocation, focusedId]);

  // Bring the card of a tapped pin into view without scrolling any ancestor.
  useEffect(() => {
    const rail = railRef.current;
    const card = rail?.querySelector<HTMLElement>(`[data-culture-id="${focusedId}"]`);
    if (!rail || !card) return;
    rail.scrollTo({ left: card.offsetLeft - (rail.clientWidth - card.clientWidth) / 2 });
  }, [cards, focusedId]);

  if (cards.length === 0) return null;

  return (
    <ul ref={railRef} className='map-card-rail pointer-events-auto' aria-label={t('지도 주변 행사', 'Events on the map')}>
      {cards.map(culture => (
        <MapCard
          key={culture.id}
          culture={culture}
          currentLocation={currentLocation}
          isFocused={culture.id === focusedId}
          onOpenCulture={onOpenCulture}
        />
      ))}
    </ul>
  );
};

export default MapCardRail;
