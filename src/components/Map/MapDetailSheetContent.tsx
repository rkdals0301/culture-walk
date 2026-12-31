'use client';

import GoogleAdSlot from '@/components/Ads/GoogleAdSlot';
import Button from '@/components/Common/Button';
import CultureCategoryBadge from '@/components/Common/CultureCategoryBadge';
import DetailNavigationSkeleton from '@/components/Common/DetailNavigationSkeleton';
import SaveCultureButton from '@/components/Common/SaveCultureButton';
import AddToCalendar from '@/components/CultureDetail/AddToCalendar';
import CultureDetailFacts from '@/components/CultureDetail/CultureDetailFacts';
import EnglishSourceNote from '@/components/CultureDetail/EnglishSourceNote';
import { MapDetailImageRail } from '@/components/Map/MapDetailImageRail';
import { MapDetailInformationSections } from '@/components/Map/MapDetailInformationSections';
import { CultureDetailPoster } from '@/components/Map/MapDetailShared';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureDetailViewModel } from '@/utils/cultureDetailViewModel';

import Link from 'next/link';

import { ExternalLink } from 'lucide-react';

import ArrowBackIcon from '../../../public/assets/images/arrow-back-icon.svg';

const ADSENSE_DETAIL_SLOT = process.env.NEXT_PUBLIC_ADSENSE_SLOT_DETAIL_PANEL;

const PRICE_BADGE_CLASS_NAMES = {
  free: 'border-[var(--color-success-subtle)] bg-[var(--color-success-subtle)] text-[var(--color-success-text)]',
  partial: 'border-[var(--color-warning-subtle)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-text)]',
  paid: 'border-[var(--color-accent-subtle)] bg-[var(--color-accent-subtle)] text-[var(--color-accent-text)]',
  unknown: 'border-[var(--color-border-primary)] bg-[var(--color-surface-chip)] text-[var(--color-text-secondary)]',
} as const;

export const MapDetailFallback = ({ culture }: { culture: FormattedCultureDetail }) => {
  const { href, locale, t } = useI18n();
  const hasExternalLinks = Boolean(culture.homepageAddress || culture.homepageDetailAddress);

  return (
    <article className='walk-rounded rounded-t-[1.5rem] min-[1280px]:rounded-none bottom-sheet-panel surface-panel pointer-events-auto fixed inset-x-0 bottom-0 z-50 flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] md:inset-x-auto md:left-auto md:right-6 md:w-[420px] lg:h-auto min-[1280px]:left-[var(--map-sidebar-width)] min-[1280px]:right-auto min-[1280px]:h-[calc(100dvh-72px)] min-[1280px]:w-[480px] min-[1280px]:border-b-0 min-[1280px]:border-l-0 min-[1280px]:border-t-0'>
      <div className='flex shrink-0 items-center justify-center pb-1 pt-2 lg:hidden' aria-hidden='true'>
        <div className='bg-[var(--color-text-tertiary)]/35 h-1.5 w-10 rounded-full' />
      </div>
      <header className='border-b border-[var(--color-detail-divider)] px-5 pb-5 pt-2 lg:pt-4'>
        <div className='mb-4 flex items-center justify-between'>
          <Link
            href={href('/map')}
            prefetch={false}
            className='inline-flex items-center gap-1.5 text-sm font-bold text-[var(--color-brand-primary)] transition hover:opacity-80'
          >
            <ArrowBackIcon className='size-3.5' />
            {t('지도 목록', 'Map list')}
          </Link>
          <Link
            href={href(`/cultures/${culture.id}`)}
            prefetch={false}
            className='inline-flex items-center gap-1 text-sm font-bold text-[var(--color-brand-primary)] transition hover:opacity-80'
          >
            {t('전체 상세 보기', 'Full details')}
            <ExternalLink className='size-3' />
          </Link>
        </div>
        <div className='flex items-center gap-2'>
          <CultureCategoryBadge classification={culture.classification} className='px-2 py-1 text-sm' />
          {culture.guName && (
            <span className='text-xs font-semibold text-[var(--color-text-secondary)]'>
              {formatRegionName(culture.guName, locale)}
            </span>
          )}
        </div>
        <h1 className='mt-2.5 text-xl font-bold leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-2xl'>
          {culture.title}
        </h1>
        <EnglishSourceNote culture={culture} />
      </header>

      <div className='bottom-sheet-scroll-region min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5'>
        <CultureDetailPoster culture={culture} priority />
        <CultureDetailFacts culture={culture} detail={getCultureDetailViewModel(culture, locale)} />

        {culture.overview && (
          <section className='mt-6 border-t border-[var(--color-detail-divider)] pt-5'>
            <h2 className='text-sm font-bold uppercase tracking-wider text-[var(--color-brand-primary)]'>
              {t('행사 소개', 'About')}
            </h2>
            <p className='mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-[var(--color-text-secondary)]'>
              {culture.overview}
            </p>
          </section>
        )}

        {hasExternalLinks && (
          <nav
            className='mt-6 grid auto-cols-fr grid-flow-col gap-2.5 border-t border-[var(--color-detail-divider)] pt-5'
            aria-label={t('행사 링크', 'Event links')}
          >
            {culture.homepageAddress && (
              <a
                href={culture.homepageAddress}
                target='_blank'
                rel='noreferrer'
                className='flex h-11 items-center justify-center gap-1.5 border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3 text-sm font-bold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)]'
              >
                <span>{t('공식 홈페이지', 'Official website')}</span>
                <ExternalLink aria-hidden='true' className='size-3.5 opacity-70' strokeWidth={2} />
              </a>
            )}
            {culture.homepageDetailAddress && (
              <a
                href={culture.homepageDetailAddress}
                target='_blank'
                rel='noreferrer'
                className='flex h-11 items-center justify-center gap-1.5 walk-action px-3 text-sm font-bold transition'
              >
                <span>{t('예약 / 상세', 'Tickets & details')}</span>
                <ExternalLink aria-hidden='true' className='size-3.5' strokeWidth={2} />
              </a>
            )}
          </nav>
        )}
      </div>
    </article>
  );
};

interface MapDetailSheetFooterProps {
  culture: FormattedCultureDetail;
  onOpenExternalLink: (url?: string) => void;
}

export const MapDetailSheetFooter = ({ culture, onOpenExternalLink }: MapDetailSheetFooterProps) => {
  const { t } = useI18n();
  const hasHomepage = Boolean(culture.homepageAddress);
  const hasBookingLink = Boolean(culture.homepageDetailAddress);
  if (!hasHomepage && !hasBookingLink) return null;

  return (
    <div className={`grid gap-2.5 ${hasHomepage && hasBookingLink ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {hasHomepage && (
        <Button
          fullWidth
          ariaLabel={t('행사 공식 홈페이지로 이동', 'Open the official website')}
          onClick={() => onOpenExternalLink(culture.homepageAddress)}
          variant='secondary'
          className='rounded-[var(--radius-control)]'
        >
          <span>{t('공식 홈페이지', 'Official website')}</span>
          <ExternalLink aria-hidden='true' className='ml-1.5 size-4' strokeWidth={1.8} />
        </Button>
      )}
      {hasBookingLink && (
        <Button
          fullWidth
          ariaLabel={t('예약 웹사이트로 이동', 'Open the booking website')}
          onClick={() => onOpenExternalLink(culture.homepageDetailAddress)}
          variant='success'
          className='rounded-[var(--radius-control)]'
        >
          <span>{t('예약하기', 'Book')}</span>
          <ExternalLink aria-hidden='true' className='ml-1.5 size-4' strokeWidth={1.8} />
        </Button>
      )}
    </div>
  );
};

interface MapDetailSheetContentProps {
  culture: FormattedCultureDetail | null;
  imageSrc?: string;
  imageFailed: boolean;
  failedAdditionalImages: Record<string, boolean>;
  onBackToMap: () => void;
  onImageError: () => void;
  onSelectImage: (url: string) => void;
  onAdditionalImageError: (url: string) => void;
}

export const MapDetailSheetContent = ({
  culture,
  imageSrc,
  imageFailed,
  failedAdditionalImages,
  onBackToMap,
  onImageError,
  onSelectImage,
  onAdditionalImageError,
}: MapDetailSheetContentProps) => {
  const { href, locale, t } = useI18n();
  if (!culture) {
    return (
      <div className='surface-card flex flex-col items-center justify-center gap-4 p-6 text-center'>
        <p className='text-lg font-semibold'>{t('행사 정보를 찾을 수 없습니다.', 'We could not find this event.')}</p>
        <Button ariaLabel={t('목록으로 돌아가기', 'Back to the list')} onClick={onBackToMap}>
          {t('목록으로 돌아가기', 'Back to the list')}
        </Button>
      </div>
    );
  }

  const { hasOverview, hasProgram, priceTone, visibleAdditionalInformation } = getCultureDetailViewModel(culture);
  return (
    <div className='flex flex-col gap-4'>
      <div className='flex items-start justify-between gap-3'>
        <h1 className='text-xl font-bold leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-2xl'>
          {culture.title}
        </h1>
        <SaveCultureButton culture={culture} variant='chip' />
      </div>

      <div className='flex items-center justify-between gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <CultureCategoryBadge classification={culture.classification} className='px-2 py-1 text-sm' />
          {culture.guName && (
            <span className='text-sm font-semibold text-[var(--color-text-secondary)]'>
              {formatRegionName(culture.guName, locale)}
            </span>
          )}
          <span className={`rounded-[0.375rem] border px-2 py-1 text-sm font-bold ${PRICE_BADGE_CLASS_NAMES[priceTone]}`}>
            {culture.displayPrice}
          </span>
        </div>
        <Link
          href={href(`/cultures/${culture.id}`)}
          className='rounded-[var(--radius-control)] inline-flex min-h-11 shrink-0 items-center gap-1 border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3 text-sm font-bold text-[var(--color-brand-primary)] transition hover:bg-[var(--color-surface-chip)] active:scale-95'
        >
          <span>{t('상세보기', 'Details')}</span>
          <ExternalLink className='size-3' />
          <DetailNavigationSkeleton />
        </Link>
      </div>

      <EnglishSourceNote culture={culture} />

      <CultureDetailPoster
        culture={culture}
        imageSrc={imageSrc}
        imageFailed={imageFailed}
        onImageError={onImageError}
        onSelectImage={onSelectImage}
        priority
      />

      <MapDetailImageRail
        culture={culture}
        imageSrc={imageSrc}
        failedAdditionalImages={failedAdditionalImages}
        onSelectImage={onSelectImage}
        onAdditionalImageError={onAdditionalImageError}
      />

      <CultureDetailFacts culture={culture} detail={getCultureDetailViewModel(culture, locale)} />
      <AddToCalendar culture={culture} />
      <MapDetailInformationSections
        culture={culture}
        hasOverview={hasOverview}
        hasProgram={hasProgram}
        visibleAdditionalInformation={visibleAdditionalInformation}
      />

      {ADSENSE_DETAIL_SLOT && (
        <div className='surface-card p-2.5'>
          <GoogleAdSlot slot={ADSENSE_DETAIL_SLOT} className='min-h-[88px]' />
        </div>
      )}
    </div>
  );
};
