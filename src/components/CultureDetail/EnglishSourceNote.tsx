'use client';

import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';

/** English pages say where the English comes from, and keep the Korean title for signs, taxis and searches. */
const EnglishSourceNote = ({ culture }: { culture: FormattedCultureDetail }) => {
  const { locale } = useI18n();
  if (locale !== 'en') return null;

  const { en, original } = culture;
  return (
    <div className='mt-4 border-l-4 border-[var(--color-border-strong)] pl-3 text-sm leading-relaxed text-[var(--color-text-secondary)]'>
      {original && original.title !== culture.title && (
        <p lang='ko' className='text-base font-bold text-[var(--color-text-primary)]'>
          {original.title}
        </p>
      )}
      <p>
        {!en
          ? 'Details for this event are only available in Korean for now.'
          : en.source === 'official'
            ? 'English information from the Korea Tourism Organization.'
            : 'Automatically translated from Korean. Check dates and prices with the organizer before you go.'}
      </p>
    </div>
  );
};

export default EnglishSourceNote;
