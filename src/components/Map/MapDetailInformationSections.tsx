'use client';

import AccessibilityInfo from '@/components/CultureDetail/AccessibilityInfo';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import type { CultureAdditionalInformation } from '@/types/culture';
import {
  formatCultureDetailText,
  hasMeaningfulCultureValue,
  isStreetAddress,
  splitTextLinks,
} from '@/utils/cultureUtils';

import { ChevronDown } from 'lucide-react';

interface MapDetailInformationSectionsProps {
  culture: FormattedCultureDetail;
  hasOverview: boolean;
  hasProgram: boolean;
  visibleAdditionalInformation: CultureAdditionalInformation[];
}

export const MapDetailInformationSections = ({
  culture,
  hasOverview,
  hasProgram,
  visibleAdditionalInformation,
}: MapDetailInformationSectionsProps) => {
  const { t } = useI18n();
  // A street address is already shown as the address of the event.
  const placeGuide = isStreetAddress(culture.original?.placeInformation ?? culture.placeInformation)
    ? ''
    : culture.placeInformation;
  const hasUsageInformation = [
    culture.bookingPlace,
    placeGuide,
    culture.festivalGrade,
    culture.discountInformation,
  ].some(hasMeaningfulCultureValue);

  return (
    <>
      {hasOverview && (
        <section className='border-t border-[var(--color-detail-divider)] pt-4'>
          <h2 className='text-xl font-extrabold tracking-[-0.03em] text-[var(--color-text-primary)]'>
            {t('행사 소개', 'About')}
          </h2>
          <p className='mt-2 whitespace-pre-line break-words text-sm leading-6 text-[var(--color-text-secondary)]'>
            {culture.overview}
          </p>
        </section>
      )}

      {hasProgram && (
        <section className='border-t border-[var(--color-detail-divider)] pt-4'>
          <h2 className='text-xl font-extrabold tracking-[-0.03em] text-[var(--color-text-primary)]'>
            {t('프로그램', 'Program')}
          </h2>
          <p className='mt-2 whitespace-pre-line break-words text-sm leading-6 text-[var(--color-text-secondary)]'>
            {culture.programIntroduction}
          </p>
        </section>
      )}

      {hasUsageInformation && (
        <section className='border-t border-[var(--color-detail-divider)] pt-4'>
          <h2 className='text-xl font-extrabold tracking-[-0.03em] text-[var(--color-text-primary)]'>
            {t('이용 안내', 'Visitor information')}
          </h2>
          <dl className='mt-2 grid gap-2 text-sm leading-6 text-[var(--color-text-secondary)]'>
            {hasMeaningfulCultureValue(culture.bookingPlace) && (
              <div className='grid grid-cols-[3.8rem_1fr] gap-3'>
                <dt className='font-semibold text-[var(--color-text-primary)]'>{t('예매처', 'Tickets')}</dt>
                <dd className='whitespace-pre-line break-words'>{splitTextLinks(formatCultureDetailText(culture.bookingPlace)).map((segment, index) =>
                  segment.type === 'link' ? (
                    <a
                      key={`${segment.value}-${index}`}
                      href={segment.value}
                      target='_blank'
                      rel='noreferrer'
                      className='inline-flex min-h-11 items-center font-bold text-[var(--color-accent-text)] underline underline-offset-4'
                    >
                      {t('예매 페이지 열기', 'Open ticket page')}
                    </a>
                  ) : (
                    <span key={`${segment.value}-${index}`} className='mr-2'>{segment.value}</span>
                  )
                )}</dd>
              </div>
            )}
            {hasMeaningfulCultureValue(placeGuide) && (
              <div className='grid grid-cols-[3.8rem_1fr] gap-3'>
                <dt className='font-semibold text-[var(--color-text-primary)]'>{t('장소 안내', 'Getting around')}</dt>
                <dd className='whitespace-pre-line break-words'>{formatCultureDetailText(placeGuide)}</dd>
              </div>
            )}
            {hasMeaningfulCultureValue(culture.festivalGrade) && (
              <div className='grid grid-cols-[3.8rem_1fr] gap-3'>
                <dt className='font-semibold text-[var(--color-text-primary)]'>{t('등급', 'Grade')}</dt>
                <dd className='break-words'>{culture.festivalGrade}</dd>
              </div>
            )}
            {hasMeaningfulCultureValue(culture.discountInformation) && (
              <div className='grid grid-cols-[3.8rem_1fr] gap-3'>
                <dt className='font-semibold text-[var(--color-text-primary)]'>{t('할인', 'Discounts')}</dt>
                <dd className='whitespace-pre-line break-words'>
                  {formatCultureDetailText(culture.discountInformation)}
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}

      <AccessibilityInfo culture={culture} compact />

      {visibleAdditionalInformation.length > 0 && (
        <details open className='group border-t border-[var(--color-detail-divider)] pt-4'>
          <summary className='flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'>
            <span>{t('추가 안내', 'More information')}</span>
            <ChevronDown
              className='size-4 shrink-0 text-[var(--color-text-tertiary)] transition-transform duration-200 group-open:rotate-180'
              strokeWidth={1.8}
            />
          </summary>
          <dl className='mt-3 grid gap-3 text-sm leading-6 text-[var(--color-text-secondary)]'>
            {visibleAdditionalInformation.map((item, index) => (
              <div key={`${item.name}:${index}`}>
                <dt className='font-semibold text-[var(--color-text-primary)]'>{item.name}</dt>
                <dd className='mt-1 whitespace-pre-line break-words'>{item.text}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </>
  );
};
