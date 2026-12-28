'use client';

import type { FormattedCultureDetail } from '@/types/culture';
import { createGoogleCalendarUrl, getCultureVisitDates, isCultureVisitDate } from '@/utils/cultureCalendar';

import { useId, useState } from 'react';

import { CalendarPlus, ChevronDown } from 'lucide-react';

const LINK_CLASS_NAME =
  'flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3 text-xs font-semibold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]';

const formatVisitDate = (dateKey: string) =>
  new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(
    new Date(dateKey)
  );

const AddToCalendar = ({ culture }: { culture: FormattedCultureDetail }) => {
  const fieldId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const dates = getCultureVisitDates(culture);
  if (!dates) return null;

  const visitDate = selectedDate ?? dates.min;
  const isValid = isCultureVisitDate(culture, visitDate) && visitDate >= dates.min;

  return (
    <section aria-label='캘린더에 추가' className='mt-4'>
      <button
        type='button'
        onClick={() => setIsOpen(current => !current)}
        aria-expanded={isOpen}
        aria-controls={`${fieldId}-panel`}
        className='flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-detail-divider)] px-4 text-xs font-semibold text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
      >
        <CalendarPlus aria-hidden='true' className='size-4 text-[var(--color-brand-primary)]' strokeWidth={1.8} />
        <span>캘린더에 추가</span>
        <ChevronDown
          aria-hidden='true'
          className={`size-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <div
          id={`${fieldId}-panel`}
          className='mt-2 grid gap-3 rounded-lg border border-[var(--color-detail-divider)] p-3'
        >
          {dates.min === dates.max ? (
            <p className='text-sm font-medium text-[var(--color-text-primary)]'>
              방문일 {formatVisitDate(dates.min)}
            </p>
          ) : (
            <div className='grid gap-1.5'>
              <label htmlFor={fieldId} className='text-xs font-medium text-[var(--color-text-secondary)]'>
                방문할 날짜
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
                className='h-11 w-full min-w-0 appearance-none rounded-lg border border-[var(--color-border-primary)] bg-[var(--color-surface-secondary)] px-3 text-base text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] sm:text-sm'
              />
            </div>
          )}

          {isValid && (
            <div className='grid grid-cols-2 gap-2'>
              {/* A new tab keeps the installed web app from being replaced by the calendar file. */}
              <a
                href={`/api/cultures/${culture.id}/calendar?date=${encodeURIComponent(visitDate)}`}
                target='_blank'
                rel='noreferrer'
                className={LINK_CLASS_NAME}
              >
                애플·기본 캘린더
              </a>
              <a
                href={createGoogleCalendarUrl(culture, visitDate)}
                target='_blank'
                rel='noreferrer'
                className={LINK_CLASS_NAME}
              >
                구글 캘린더
              </a>
            </div>
          )}

          <p
            id={`${fieldId}-help`}
            role={isValid ? undefined : 'alert'}
            className='text-xs leading-relaxed text-[var(--color-text-secondary)]'
          >
            {isValid
              ? '애플·기본 캘린더에는 전날 오전 9시 알림이 함께 들어갑니다. 구글 캘린더는 내 기본 알림 설정을 따릅니다.'
              : `${formatVisitDate(dates.min)}부터 ${formatVisitDate(dates.max)} 사이의 날짜를 선택해 주세요.`}
          </p>
        </div>
      )}
    </section>
  );
};

export default AddToCalendar;
