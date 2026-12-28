'use client';

import FeedCultureCard from '@/components/Feed/FeedCultureCard';
import { useSavedCultures } from '@/hooks/useSavedCultures';
import type { CultureListItemDto, FormattedCultureListItem } from '@/types/culture';
import { getJson } from '@/utils/apiClient';
import { sortCulturesByRelevantDate } from '@/utils/cultureSort';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { formatCultureData } from '@/utils/cultureUtils';
import { getKoreaDateStartIso } from '@/utils/dateUtils';
import { savedCulturesStore } from '@/utils/savedCultures';

import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

import { Heart } from 'lucide-react';

const GRID_CLASS_NAME = 'grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

const ignoreOpen = () => undefined;

const CultureGrid = ({ cultures }: { cultures: FormattedCultureListItem[] }) => (
  <div className={GRID_CLASS_NAME}>
    {cultures.map(culture => (
      <FeedCultureCard key={culture.id} culture={culture} onOpenCulture={ignoreOpen} />
    ))}
  </div>
);

const SavedCulturesView = () => {
  const savedCultures = useSavedCultures();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const ids = savedCulturesStore.getSnapshot().map(culture => culture.id);
    if (ids.length === 0) return;

    const controller = new AbortController();
    getJson<{ items: CultureListItemDto[] }>('/api/cultures/saved', {
      params: { ids: ids.join(',') },
      signal: controller.signal,
    })
      .then(({ items }) => {
        if (!controller.signal.aborted) savedCulturesStore.refresh(items);
      })
      // The copies stored on the device stay on screen when the refresh fails.
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const { current, ended } = useMemo(() => {
    const sorted = sortCulturesByRelevantDate(formatCultureData([...savedCultures]), getKoreaDateStartIso());
    const isEnded = (culture: FormattedCultureListItem) =>
      getCultureTimingStatus(culture.startDate, culture.endDate)?.variant === 'ended';
    return { current: sorted.filter(culture => !isEnded(culture)), ended: sorted.filter(isEnded) };
  }, [savedCultures]);

  return (
    <div className='h-full overflow-y-auto bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]'>
      <div className='mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 sm:pt-24 lg:px-8'>
        <h1 className='text-lg font-bold tracking-tight sm:text-xl'>찜한 행사</h1>
        <p className='mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]'>
          가까운 일정부터 보여드려요. 찜은 로그인 없이 이 브라우저에만 저장되며, 브라우저 데이터를 지우거나 오래 방문하지
          않으면 사라질 수 있어요.
        </p>

        {!isMounted ? (
          <p role='status' className='py-16 text-center text-sm text-[var(--color-text-secondary)]'>
            찜한 행사를 불러오는 중입니다.
          </p>
        ) : savedCultures.length === 0 ? (
          <div className='flex min-h-[360px] flex-col items-center justify-center gap-3 text-center'>
            <Heart aria-hidden='true' className='size-10 text-[var(--color-text-tertiary)] opacity-50' />
            <h2 className='text-base font-bold'>아직 찜한 행사가 없습니다</h2>
            <p className='text-xs text-[var(--color-text-secondary)]'>행사 포스터의 하트를 누르면 여기에 모입니다.</p>
            <Link
              href='/'
              className='mt-2 inline-flex min-h-11 items-center rounded-lg bg-[var(--color-brand-primary)] px-4 text-xs font-bold text-[var(--color-brand-on-primary)] transition-colors hover:bg-[var(--color-brand-hover)]'
            >
              행사 둘러보기
            </Link>
          </div>
        ) : (
          <>
            {current.length > 0 && (
              <section aria-labelledby='saved-current-title' className='mt-6'>
                <h2 id='saved-current-title' className='mb-3 text-sm font-bold'>
                  갈 수 있는 행사 {current.length}개
                </h2>
                <CultureGrid cultures={current} />
              </section>
            )}
            {ended.length > 0 && (
              <section aria-labelledby='saved-ended-title' className='mt-10'>
                <div className='mb-3 flex items-center justify-between gap-3'>
                  <h2 id='saved-ended-title' className='text-sm font-bold'>
                    종료된 행사 {ended.length}개
                  </h2>
                  <button
                    type='button'
                    onClick={() => savedCulturesStore.remove(ended.map(culture => culture.id))}
                    className='inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-bold text-[var(--color-brand-primary)] hover:bg-[var(--color-surface-chip)]'
                  >
                    종료된 행사 비우기
                  </button>
                </div>
                <CultureGrid cultures={ended} />
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default SavedCulturesView;
