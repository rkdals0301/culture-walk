'use client';

import type { Locale } from '@/i18n/locale';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { createGoogleCalendarUrl, getCultureVisitDates, isCultureVisitDate } from '@/utils/cultureCalendar';

import { useId, useState } from 'react';

import { CalendarPlus, ChevronDown } from 'lucide-react';

const LINK_CLASS_NAME =
  'flex min-h-11 items-center justify-center bg-[var(--color-brand-primary)] px-3 text-sm font-bold text-[var(--color-brand-on-primary)] transition hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]';

const formatDate = (dateKey: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(dateKey));

const AddToCalendar = ({ culture }: { culture: FormattedCultureDetail }) => {
  const { locale, t } = useI18n();
  const fieldId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const formatVisitDate = (dateKey: string) => formatDate(dateKey, locale);
  const dates = getCultureVisitDates(culture);
  if (!dates) return null;

  const visitDate = selectedDate ?? dates.min;
  const isValid = isCultureVisitDate(culture, visitDate) && visitDate >= dates.min;

  return (
    <section aria-label={t('캘린더에 추가', 'Add to calendar')} className='mt-4'>
      <button
        type='button'
        onClick={() => setIsOpen(current => !current)}
        aria-expanded={isOpen}
        aria-controls={`${fieldId}-panel`}
        className='flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border-primary)] px-4 text-base font-bold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
      >
        <CalendarPlus aria-hidden='true' className='size-5' strokeWidth={1.8} />
        <span>{t('캘린더에 추가', 'Add to calendar')}</span>
        <ChevronDown
          aria-hidden='true'
          className={`size-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <div id={`${fieldId}-panel`} className='mt-2 grid gap-3 rounded-[var(--radius-panel)] border border-[var(--color-border-primary)] p-4'>
          {dates.min === dates.max ? (
            <p className='text-sm font-medium text-[var(--color-text-primary)]'>
              {t('방문일', 'Date:')} {formatVisitDate(dates.min)}
            </p>
          ) : (
            <div className='grid gap-1.5'>
              <label htmlFor={fieldId} className='text-sm font-medium text-[var(--color-text-secondary)]'>
                {t('방문할 날짜', 'Date of your visit')}
              </label>
              <input
                id={fieldId}
                type='date'
                value={visitDate}
                min={dates.min}
                max={dates.max}
                onChange={event => setSelectedDate(event.target.value)}
                aria-invalid={!isValid}
                aria-describedby={`${fieldId}-help`}
                className='h-11 w-full min-w-0 appearance-none rounded-[var(--radius-control)] border border-[var(--color-input-border)] bg-[var(--color-surface-secondary)] px-3 text-base text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] sm:text-sm'
              />
            </div>
          )}

          {isValid && (
            <div className='grid grid-cols-2 gap-2'>
              {/* A new tab keeps the installed web app from being replaced by the calendar file. */}
              <a
                href={`/api/cultures/${culture.id}/calendar?date=${encodeURIComponent(visitDate)}${locale === 'en' ? '&lang=en' : ''}`}
                target='_blank'
                rel='noreferrer'
                className={LINK_CLASS_NAME}
              >
                {t('애플·기본 캘린더', 'Apple / default')}
              </a>
              <a
                href={createGoogleCalendarUrl(culture, visitDate, locale)}
                target='_blank'
                rel='noreferrer'
                className={LINK_CLASS_NAME}
              >
                {t('구글 캘린더', 'Google Calendar')}
              </a>
            </div>
          )}

          <p
            id={`${fieldId}-help`}
            role={isValid ? undefined : 'alert'}
            className='text-sm leading-relaxed text-[var(--color-text-secondary)]'
          >
            {isValid
              ? t(
                  '애플·기본 캘린더에는 전날 오전 9시 알림이 함께 들어갑니다. 구글 캘린더는 내 기본 알림 설정을 따릅니다.',
                  'The Apple / default entry includes a reminder at 9 AM the day before. Google Calendar uses your own reminder settings.'
                )
              : t(
                  `${formatVisitDate(dates.min)}부터 ${formatVisitDate(dates.max)} 사이의 날짜를 선택해 주세요.`,
                  `Choose a date between ${formatVisitDate(dates.min)} and ${formatVisitDate(dates.max)}.`
                )}
          </p>
        </div>
      )}
    </section>
  );
};

export default AddToCalendar;
