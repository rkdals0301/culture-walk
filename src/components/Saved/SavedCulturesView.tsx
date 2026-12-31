'use client';

import FilterChip from '@/components/Common/FilterChip';
import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';
import FeedCultureCard from '@/components/Feed/FeedCultureCard';
import FeedSkeleton from '@/components/Feed/FeedSkeleton';
import BottomTabs from '@/components/Navigation/BottomTabs';
import { useCulturePeriodRange } from '@/hooks/useCulturePeriodRange';
import { useSavedCultures } from '@/hooks/useSavedCultures';
import { useI18n } from '@/i18n/useI18n';
import type { CultureListItemDto, FormattedCultureListItem } from '@/types/culture';
import { getJson } from '@/utils/apiClient';
import { sortCulturesByRelevantDate } from '@/utils/cultureSort';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { formatCultureData } from '@/utils/cultureUtils';
import { getKoreaDateStartIso } from '@/utils/dateUtils';
import { savedCulturesStore } from '@/utils/savedCultures';
import { filterSavedCultures, type SavedFilterKey } from '@/utils/savedFilters';

import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

const ignoreOpen = () => undefined;

const SAVED_FILTERS: ReadonlyArray<{ key: SavedFilterKey; label: string; labelEn: string }> = [
  { key: 'all', label: '전체', labelEn: 'All' },
  { key: 'today', label: '오늘', labelEn: 'Today' },
  { key: 'weekend', label: '이번 주말', labelEn: 'This weekend' },
  { key: 'free', label: '무료', labelEn: 'Free' },
];

const CultureGrid = ({ cultures, isFirst = false }: { cultures: FormattedCultureListItem[]; isFirst?: boolean }) => (
  <div className='poster-wall'>
    {cultures.map((culture, index) => (
      <FeedCultureCard
        key={culture.id}
        culture={culture}
        onOpenCulture={ignoreOpen}
        isAboveFold={isFirst && index < 2}
        isLcpCandidate={isFirst && index === 0}
      />
    ))}
  </div>
);

const SavedCulturesView = () => {
  const { href, locale, t } = useI18n();
  const savedCultures = useSavedCultures();
  const [isMounted, setIsMounted] = useState(false);
  const [filter, setFilter] = useState<SavedFilterKey>('all');
  const todayRange = useCulturePeriodRange('today');
  const weekendRange = useCulturePeriodRange('weekend');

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
    const sorted = sortCulturesByRelevantDate(formatCultureData([...savedCultures], locale), getKoreaDateStartIso());
    const isEnded = (culture: FormattedCultureListItem) =>
      getCultureTimingStatus(culture.startDate, culture.endDate)?.variant === 'ended';
    return { current: sorted.filter(culture => !isEnded(culture)), ended: sorted.filter(isEnded) };
  }, [locale, savedCultures]);

  const filtered = useMemo(
    () => filterSavedCultures(current, { today: todayRange, weekend: weekendRange }),
    [current, todayRange, weekendRange]
  );
  const shown = filtered[filter];
  // "All" keeps past events in their own section below, so its count covers them too.
  const countOf = (key: SavedFilterKey) => (key === 'all' ? savedCultures.length : filtered[key].length);

  return (
    <div className='relative flex h-full flex-col bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]'>
      <div className='walk-dock-scroll min-h-0 flex-1 overflow-y-auto'>
        <div className='explore-frame explore-heading pb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:pb-16'>
          <h1 className='walk-title flex items-center gap-2'>
            {t('찜한 행사', 'Saved events')}
            {isMounted && savedCultures.length > 0 && (
              <span aria-hidden='true' className='walk-count'>
                {savedCultures.length}
              </span>
            )}
          </h1>
          <p className='mt-2 max-w-[40ch] text-[0.9375rem] leading-relaxed text-[var(--color-text-secondary)] sm:text-base'>
            {t('가까운 일정부터 보여드려요.', 'Soonest first.')}
            <br />
            {t('찜은 이 브라우저에만 저장돼요.', 'Events are saved only in this browser.')}
          </p>

          {!isMounted ? (
            <div role='status' className='mt-6'>
              <span className='sr-only'>{t('찜한 행사를 불러오는 중입니다.', 'Loading your saved events.')}</span>
              <div aria-hidden='true'>
                <FeedSkeleton count={4} />
              </div>
            </div>
          ) : savedCultures.length === 0 ? (
            <div className='mt-6 sm:mt-8'>
              <PosterNotice
                title={t('아직 찜한 행사가 없습니다', 'No saved events yet')}
              >
                <p>
                  {t(
                    '가고 싶은 행사의 하트를 누르면 포스터가 여기에 붙어요.',
                    'Tap the heart on an event and its poster goes up here.'
                  )}
                </p>
                <PosterNoticeActions>
                  <Link href={href('/')} prefetch={false} className={POSTER_NOTICE_ACTION}>
                    {t('행사 둘러보기', 'Browse events')}
                  </Link>
                </PosterNoticeActions>
              </PosterNotice>
            </div>
          ) : (
            <>
              <div role='group' aria-label={t('찜한 행사 거르기', 'Filter saved events')} className='walk-chip-rail mt-4'>
                {SAVED_FILTERS.map(({ key, label, labelEn }) => (
                  <FilterChip key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                    {t(label, labelEn)} <span className='tabular-nums'>{countOf(key)}</span>
                  </FilterChip>
                ))}
              </div>
              {shown.length > 0 ? (
                <section aria-labelledby='saved-current-title' className='mt-3'>
                  <h2 id='saved-current-title' className='sr-only'>
                    {t(`갈 수 있는 행사 ${shown.length}개`, `You can still go (${shown.length})`)}
                  </h2>
                  <CultureGrid cultures={shown} isFirst />
                </section>
              ) : (
                filter !== 'all' && (
                  <p role='status' className='mt-8 text-center text-sm font-semibold text-[var(--color-text-secondary)]'>
                    {t('조건에 맞는 찜한 행사가 없어요.', 'No saved events match.')}
                  </p>
                )
              )}
              {filter === 'all' && ended.length > 0 && (
                <section aria-labelledby='saved-ended-title' className='mt-10'>
                  <div className='mb-3 flex items-center justify-between gap-3'>
                    <h2 id='saved-ended-title' className='text-xl font-extrabold'>
                      {t(`종료된 행사 ${ended.length}개`, `Past events (${ended.length})`)}
                    </h2>
                    <button
                      type='button'
                      onClick={() => savedCulturesStore.remove(ended.map(culture => culture.id))}
                      className='inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4 hover:bg-[var(--color-surface-chip)]'
                    >
                      {t('종료된 행사 비우기', 'Clear past events')}
                    </button>
                  </div>
                  <CultureGrid cultures={ended} />
                </section>
              )}
              <p className='mt-10 text-xs leading-relaxed text-[var(--color-text-tertiary)]'>
                {t(
                  '브라우저 데이터를 지우거나 오래 방문하지 않으면 찜이 사라질 수 있어요.',
                  'Clearing browser data or a long absence can erase saved events.'
                )}
              </p>
            </>
          )}
        </div>
      </div>
      <div className='pointer-events-none absolute inset-x-0 bottom-0 z-40'>
        <BottomTabs active='saved' />
      </div>
    </div>
  );
};

export default SavedCulturesView;
