'use client';

import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import type { CultureDetailViewModel } from '@/utils/cultureDetailViewModel';
import { formatCultureDetailText, hasMeaningfulCultureValue, splitTextLinks } from '@/utils/cultureUtils';

import { useCallback, useState } from 'react';
import { toast } from 'react-toastify';

import { Check, Copy, ExternalLink, Phone } from 'lucide-react';

interface CultureDetailFactsProps {
  culture: FormattedCultureDetail;
  detail: CultureDetailViewModel;
}

const CopyAddressButton = ({ copied, onCopy }: { copied: boolean; onCopy: () => void }) => {
  const { t } = useI18n();
  return (
    <button
      type='button'
      onClick={onCopy}
      className='-my-2.5 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 text-sm font-bold text-[var(--color-brand-primary)] transition hover:bg-[var(--color-brand-subtle)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
      title={t('주소 복사', 'Copy address')}
      aria-live='polite'
    >
      {copied ? <Check className='size-3.5' strokeWidth={1.8} /> : <Copy className='size-3.5' strokeWidth={1.8} />}
      <span>{copied ? t('복사됨', 'Copied') : t('주소 복사', 'Copy address')}</span>
    </button>
  );
};

const CultureDetailFacts = ({ culture, detail }: CultureDetailFactsProps) => {
  const { t } = useI18n();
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

  return (
    <section className='mt-7 border-t border-[var(--color-detail-divider)] text-base'>
      <dl>
        <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
          <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('일정', 'Dates')}</dt>
          <dd className='min-w-0 font-medium text-[var(--color-text-primary)]'>{culture.displayDate}</dd>
        </div>

        {displayEventTime && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('운영 시간', 'Hours')}</dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {formatCultureDetailText(displayEventTime)}
            </dd>
          </div>
        )}

        <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
          <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('장소', 'Venue')}</dt>
          <dd className='flex min-w-0 flex-wrap items-start justify-between gap-2 font-medium text-[var(--color-text-primary)]'>
            <span className='min-w-0 break-words'>{venueName || t('장소 정보 없음', 'No venue information')}</span>
            {fullAddress && !hasSeparateAddress && (
              <CopyAddressButton copied={copiedAddress} onCopy={handleCopyAddress} />
            )}
          </dd>
        </div>

        {hasSeparateAddress && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('주소', 'Address (Korean)')}
            </dt>
            <dd className='flex min-w-0 flex-wrap items-start justify-between gap-2 font-medium text-[var(--color-text-primary)]'>
              <span className='min-w-0 break-words'>{address}</span>
              <CopyAddressButton copied={copiedAddress} onCopy={handleCopyAddress} />
            </dd>
          </div>
        )}

        {placeGuide && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('장소 안내', 'Getting around')}
            </dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {placeGuide}
            </dd>
          </div>
        )}

        <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
          <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('관람료', 'Admission')}</dt>
          <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
            {displayFee}
          </dd>
        </div>

        {displayDuration && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('소요 시간', 'Duration')}
            </dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {formatCultureDetailText(displayDuration)}
            </dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.bookingPlace) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('예매처', 'Tickets')}</dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {splitTextLinks(formatCultureDetailText(culture.bookingPlace)).map((segment, index) =>
                segment.type === 'link' ? (
                  <a
                    key={`${segment.value}-${index}`}
                    href={segment.value}
                    target='_blank'
                    rel='noreferrer'
                    className='-my-2.5 mr-2 inline-flex min-h-11 items-center gap-1 font-bold text-[var(--color-accent-text)] underline underline-offset-4'
                  >
                    {t('예매 페이지 열기', 'Open ticket page')}
                    <ExternalLink aria-hidden='true' className='size-3.5' strokeWidth={1.8} />
                  </a>
                ) : (
                  <span key={`${segment.value}-${index}`} className='mr-2'>
                    {segment.value}
                  </span>
                )
              )}
            </dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.discountInformation) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('할인', 'Discounts')}</dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {formatCultureDetailText(culture.discountInformation)}
            </dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.useTarget) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('대상', 'Who it is for')}
            </dt>
            <dd className='min-w-0 font-medium text-[var(--color-text-primary)]'>{culture.useTarget}</dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.festivalGrade) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('축제 등급', 'Festival grade')}
            </dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {culture.festivalGrade}
            </dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.organizationName) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>
              {t('주최·주관', 'Organizer')}
            </dt>
            <dd className='min-w-0 whitespace-pre-line break-words font-medium text-[var(--color-text-primary)]'>
              {culture.organizationName}
            </dd>
          </div>
        )}

        {hasMeaningfulCultureValue(culture.contact) && (
          <div className='grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b border-[var(--color-detail-divider)] py-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]'>
            <dt className='pt-0.5 text-sm font-medium text-[var(--color-text-secondary)]'>{t('문의', 'Contact')}</dt>
            <dd className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-medium text-[var(--color-text-primary)]'>
              {contactSegments.map((segment, index) =>
                segment.type === 'phone' ? (
                  <a
                    key={`${segment.type}-${segment.value}-${index}`}
                    href={`tel:${segment.value.replace(/[^0-9+]/g, '')}`}
                    aria-label={t(`${segment.value} 전화 걸기`, `Call ${segment.value}`)}
                    className='inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-brand-primary)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
                  >
                    <Phone className='size-3.5' strokeWidth={1.8} />
                    <span>{segment.value}</span>
                  </a>
                ) : (
                  <span key={`${segment.type}-${index}`} className='whitespace-pre-line break-words'>
                    {segment.value}
                  </span>
                )
              )}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
};

export default CultureDetailFacts;
