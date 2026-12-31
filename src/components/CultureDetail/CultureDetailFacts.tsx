'use client';

import CultureShowtimes from '@/components/CultureDetail/CultureShowtimes';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { getCultureTone } from '@/utils/cultureCategory';
import type { CultureDetailViewModel } from '@/utils/cultureDetailViewModel';
import { formatCultureDetailText, hasMeaningfulCultureValue, splitTextLinks } from '@/utils/cultureUtils';

import { type ReactNode, useCallback, useState } from 'react';
import { toast } from 'react-toastify';

import clsx from 'clsx';
import { Check, Copy, ExternalLink, Phone } from 'lucide-react';

interface CultureDetailFactsProps {
  culture: FormattedCultureDetail;
  detail: CultureDetailViewModel;
}

/** Longer values do not fit beside another one on a phone. */
const SHORT_VALUE_LENGTH = 12;
const FACT_LABEL = 'text-xs font-semibold text-[var(--color-text-secondary)]';
const FACT_ROW = 'grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className='min-w-0'>
    <dt className={FACT_LABEL}>{label}</dt>
    <dd className='mt-0.5 min-w-0 break-words font-bold'>{children}</dd>
  </div>
);

const CopyAddressButton = ({ copied, onCopy }: { copied: boolean; onCopy: () => void }) => {
  const { t } = useI18n();
  return (
    <button
      type='button'
      onClick={onCopy}
      className='walk-pill inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 bg-[var(--color-surface-chip)] px-3 text-[0.8125rem] font-bold transition hover:bg-[var(--color-brand-subtle)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
      title={t('주소 복사', 'Copy address')}
      aria-live='polite'
    >
      {copied ? <Check className='size-3.5' strokeWidth={1.8} /> : <Copy className='size-3.5' strokeWidth={1.8} />}
      <span>{copied ? t('복사됨', 'Copied') : t('주소 복사', 'Copy address')}</span>
    </button>
  );
};

const CultureDetailFacts = ({ culture, detail }: CultureDetailFactsProps) => {
  const { locale, t } = useI18n();
  const [copiedAddress, setCopiedAddress] = useState(false);
  const {
    address,
    contactSegments,
    displayFee,
    duration: displayDuration,
    eventTime: displayEventTime,
    fullAddress,
    hasSeparateAddress,
    placeGuide,
    venueName,
  } = detail;

  const handleCopyAddress = useCallback(async () => {
    if (!fullAddress) return;
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopiedAddress(true);
      toast.success(t('주소가 복사되었습니다.', 'Address copied.'));
      window.setTimeout(() => setCopiedAddress(false), 2000);
    } catch {
      toast.error(t('주소 복사에 실패했습니다.', 'Could not copy the address.'));
    }
  }, [fullAddress, t]);

  const hasTarget = hasMeaningfulCultureValue(culture.useTarget);
  const targetLabel = /세|관람가|연령|\bages?\b/i.test(culture.useTarget ?? '') ? t('관람 연령', 'Age') : t('대상', 'Who it is for');
  // Short values share the first row with the dates; long ones get a row of their own.
  const extras = [
    { label: t('소요 시간', 'Duration'), value: displayDuration ? formatCultureDetailText(displayDuration) : '' },
    { label: targetLabel, value: hasTarget ? culture.useTarget : '' },
  ].filter(({ value }) => value);
  const inlineExtras = extras.filter(({ value }) => value.length <= SHORT_VALUE_LENGTH);
  const stackedExtras = extras.filter(({ value }) => value.length > SHORT_VALUE_LENGTH);

  const bookingSegments = hasMeaningfulCultureValue(culture.bookingPlace)
    ? splitTextLinks(formatCultureDetailText(culture.bookingPlace))
    : [];
  const bookingLinks = bookingSegments.filter(segment => segment.type === 'link');
  const bookingName = bookingSegments
    .filter(segment => segment.type === 'text')
    .map(segment => segment.value)
    .join(' ');
  const isShortBooking = bookingLinks.length <= 1 && bookingName.length <= SHORT_VALUE_LENGTH;
  const pairsPriceWithBooking = bookingSegments.length > 0 && isShortBooking && displayFee.length <= SHORT_VALUE_LENGTH + 4;

  const price = (
    <Fact label={t('관람료', 'Admission')}>
      <span className='whitespace-pre-line'>{displayFee}</span>
    </Fact>
  );
  const booking = bookingSegments.length > 0 && (
    <Fact label={t('예매처', 'Tickets')}>
      {isShortBooking && bookingLinks.length === 1 ? (
        <a
          href={bookingLinks[0].value}
          target='_blank'
          rel='noreferrer'
          aria-label={`${bookingName} ${t('예매 페이지 열기', 'Open ticket page')}`.trim()}
          className='-my-2.5 inline-flex min-h-11 items-center gap-1 font-bold underline underline-offset-4'
        >
          {bookingName || t('예매 페이지 열기', 'Open ticket page')}
          <ExternalLink aria-hidden='true' className='size-3.5' strokeWidth={1.8} />
        </a>
      ) : (
        bookingSegments.map((segment, index) =>
          segment.type === 'link' ? (
            <a
              key={`${segment.value}-${index}`}
              href={segment.value}
              target='_blank'
              rel='noreferrer'
              className='mr-2 inline-flex min-h-11 items-center gap-1 font-bold text-[var(--color-accent-text)] underline underline-offset-4'
            >
              {t('예매 페이지 열기', 'Open ticket page')}
              <ExternalLink aria-hidden='true' className='size-3.5' strokeWidth={1.8} />
            </a>
          ) : (
            <span key={`${segment.value}-${index}`} className='mr-2 whitespace-pre-line'>
              {segment.value}
            </span>
          )
        )
      )}
    </Fact>
  );

  return (
    <section className='mt-4 divide-y divide-[var(--color-detail-divider)] rounded-[var(--radius-panel)] border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3.5 text-sm'>
      <dl className='flex divide-x divide-[var(--color-detail-divider)] py-3' data-detail-summary>
        <div className='min-w-0 flex-[1.5] pr-2.5'>
          <dt className={FACT_LABEL}>{t('일정', 'Dates')}</dt>
          <dd className='mt-0.5 break-words font-bold'>{culture.displayDate}</dd>
        </div>
        {inlineExtras.map(({ label, value }) => (
          <div key={label} className='min-w-0 flex-1 px-2.5 last:pr-0'>
            <dt className={FACT_LABEL}>{label}</dt>
            <dd className='mt-0.5 break-words font-bold'>{value}</dd>
          </div>
        ))}
      </dl>

      <dl className='py-3'>
        <div className={FACT_ROW}>
          <dt className={FACT_LABEL}>{t('장소', 'Venue')}</dt>
          <dd className='flex min-w-0 flex-wrap items-start justify-between gap-x-2 gap-y-1'>
            <span className='min-w-0 flex-[1_1_9rem] break-words font-bold'>
              {venueName || t('장소 정보 없음', 'No venue information')}
              <span className='block text-[0.8125rem] font-medium text-[var(--color-text-secondary)]'>
                {hasSeparateAddress ? address : culture.guName && formatRegionName(culture.guName, locale)}
              </span>
            </span>
            {fullAddress && <CopyAddressButton copied={copiedAddress} onCopy={handleCopyAddress} />}
          </dd>
        </div>
        {placeGuide && (
          <div className={`${FACT_ROW} mt-3`}>
            <dt className={FACT_LABEL}>{t('장소 안내', 'Getting around')}</dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-bold'>{placeGuide}</dd>
          </div>
        )}
      </dl>

      {displayEventTime && (
        <div className='py-3'>
          <h2 className={`${FACT_LABEL} mb-1.5`}>
            {getCultureTone(culture.classification) === 'performance'
              ? t('공연 시간', 'Show times')
              : t('운영 시간', 'Hours')}
          </h2>
          <CultureShowtimes eventTime={displayEventTime} startDate={culture.startDate} endDate={culture.endDate} />
        </div>
      )}

      <dl className={clsx('py-3', pairsPriceWithBooking ? 'grid grid-cols-2 gap-3' : 'space-y-3')}>
        {price}
        {booking}
      </dl>

      {(stackedExtras.length > 0 ||
        hasMeaningfulCultureValue(culture.discountInformation) ||
        hasMeaningfulCultureValue(culture.festivalGrade) ||
        hasMeaningfulCultureValue(culture.organizationName) ||
        hasMeaningfulCultureValue(culture.contact)) && (
        <dl className='space-y-3 py-3'>
          {stackedExtras.map(({ label, value }) => (
            <Fact key={label} label={label}>
              <span className='whitespace-pre-line'>{value}</span>
            </Fact>
          ))}
          {hasMeaningfulCultureValue(culture.discountInformation) && (
            <Fact label={t('할인', 'Discounts')}>
              <span className='whitespace-pre-line'>{formatCultureDetailText(culture.discountInformation)}</span>
            </Fact>
          )}
          {hasMeaningfulCultureValue(culture.festivalGrade) && (
            <Fact label={t('축제 등급', 'Festival grade')}>
              <span className='whitespace-pre-line'>{culture.festivalGrade}</span>
            </Fact>
          )}
          {hasMeaningfulCultureValue(culture.organizationName) && (
            <Fact label={t('주최·주관', 'Organizer')}>
              <span className='whitespace-pre-line'>{culture.organizationName}</span>
            </Fact>
          )}
          {hasMeaningfulCultureValue(culture.contact) && (
            <Fact label={t('문의', 'Contact')}>
              <span className='flex flex-wrap items-center gap-x-3 gap-y-1'>
                {contactSegments.map((segment, index) =>
                  segment.type === 'phone' ? (
                    <a
                      key={`${segment.type}-${segment.value}-${index}`}
                      href={`tel:${segment.value.replace(/[^0-9+]/g, '')}`}
                      aria-label={t(`${segment.value} 전화 걸기`, `Call ${segment.value}`)}
                      className='-my-2.5 inline-flex min-h-11 items-center gap-1 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
                    >
                      <Phone aria-hidden='true' className='size-3.5' strokeWidth={1.8} />
                      <span>{segment.value}</span>
                    </a>
                  ) : (
                    <span key={`${segment.type}-${index}`} className='whitespace-pre-line'>
                      {segment.value}
                    </span>
                  )
                )}
              </span>
            </Fact>
          )}
        </dl>
      )}
    </section>
  );
};

export default CultureDetailFacts;
