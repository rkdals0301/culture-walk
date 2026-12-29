'use client';

import type { Translate } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';

import Link from 'next/link';

import { Compass, ExternalLink } from 'lucide-react';

export const createCultureMapExploreUrl = (culture: Pick<FormattedCultureDetail, 'id' | 'lat' | 'lng'>) => {
  const params = new URLSearchParams();
  params.set('focus', String(culture.id));
  params.set('selected', String(culture.id));
  params.set('lat', String(culture.lat));
  params.set('lng', String(culture.lng));
  params.set('level', '4');
  params.set('list', 'open');
  return `/map?${params.toString()}`;
};

const getPrimaryExternalAction = (culture: FormattedCultureDetail, t: Translate) => ({
  url: culture.homepageDetailAddress || culture.homepageAddress,
  label: culture.homepageDetailAddress
    ? t('예약 / 상세 안내', 'Tickets & details')
    : t('공식 홈페이지 바로가기', 'Official website'),
});

interface CultureDetailActionsProps {
  culture: FormattedCultureDetail;
}

export const CultureDetailDesktopActions = ({ culture }: CultureDetailActionsProps) => {
  const { href, t } = useI18n();
  const mapExploreUrl = createCultureMapExploreUrl(culture);
  const primary = getPrimaryExternalAction(culture, t);

  return (
    <div className='mt-5 hidden lg:flex lg:flex-col lg:gap-2'>
      {primary.url && (
        <a
          href={primary.url}
          target='_blank'
          rel='noreferrer'
          className='flex h-12 items-center justify-center gap-2 bg-[var(--color-brand-primary)] px-5 text-base font-bold text-[var(--color-brand-on-primary)] transition hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-[0.99]'
        >
          <span>{primary.label}</span>
          <ExternalLink className='size-3.5' strokeWidth={1.8} />
        </a>
      )}
      <Link
        href={href(mapExploreUrl)}
        prefetch={false}
        className='flex h-12 items-center justify-center gap-2 border-2 border-[var(--color-border-strong)] bg-transparent px-4 text-base font-bold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-[0.99]'
      >
        <Compass className='size-3.5' strokeWidth={1.8} />
        <span>{t('문화지도에서 위치 확인', 'See it on the map')}</span>
      </Link>
    </div>
  );
};

export const CultureDetailMobileActions = ({ culture }: CultureDetailActionsProps) => {
  const { href, t } = useI18n();
  const mapExploreUrl = createCultureMapExploreUrl(culture);
  const primary = getPrimaryExternalAction(culture, t);

  return (
    <footer className='fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pt-3 transition-colors lg:hidden'>
      <div className='mx-auto flex max-w-lg items-stretch gap-2'>
        {primary.url ? (
          <>
            <Link
              href={href(mapExploreUrl)}
              prefetch={false}
              aria-label={t('지도에서 위치 보기', 'See it on the map')}
              className='flex w-12 shrink-0 items-center justify-center border-2 border-[var(--color-border-strong)] text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
              title={t('지도에서 위치 보기', 'See it on the map')}
            >
              <Compass className='size-4' strokeWidth={1.8} />
            </Link>
            <a
              href={primary.url}
              target='_blank'
              rel='noreferrer'
              className='flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 bg-[var(--color-brand-primary)] px-3 py-1.5 text-center text-base font-bold text-[var(--color-brand-on-primary)] transition hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-[0.98]'
            >
              <span>{primary.label}</span>
              <ExternalLink className='size-3.5 shrink-0' strokeWidth={1.8} />
            </a>
          </>
        ) : (
          <Link
            href={href(mapExploreUrl)}
            prefetch={false}
            className='flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 bg-[var(--color-brand-primary)] px-3 text-center text-base font-bold text-[var(--color-brand-on-primary)] transition hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-[0.98]'
          >
            <Compass className='size-4 shrink-0' strokeWidth={1.8} />
            <span>{t('지도에서 위치 보기', 'See it on the map')}</span>
          </Link>
        )}
      </div>
    </footer>
  );
};
