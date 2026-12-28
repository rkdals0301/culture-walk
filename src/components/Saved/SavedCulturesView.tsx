'use client';

import { POSTER_NOTICE_ACTION, PosterNotice, PosterNoticeActions } from '@/components/Common/PosterNotice';
import FeedCultureCard from '@/components/Feed/FeedCultureCard';
import BottomTabs from '@/components/Navigation/BottomTabs';
import { useSavedCultures } from '@/hooks/useSavedCultures';
import { useI18n } from '@/i18n/useI18n';
import type { CultureListItemDto, FormattedCultureListItem } from '@/types/culture';
import { getJson } from '@/utils/apiClient';
import { sortCulturesByRelevantDate } from '@/utils/cultureSort';
import { getCultureTimingStatus } from '@/utils/cultureTimingStatus';
import { formatCultureData } from '@/utils/cultureUtils';
import { getKoreaDateStartIso } from '@/utils/dateUtils';
import { savedCulturesStore } from '@/utils/savedCultures';

import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

const ignoreOpen = () => undefined;

const CultureGrid = ({ cultures }: { cultures: FormattedCultureListItem[] }) => (
  <div className='poster-wall'>
    {cultures.map(culture => (
      <FeedCultureCard key={culture.id} culture={culture} onOpenCulture={ignoreOpen} />
    ))}
  </div>
);

const SavedCulturesView = () => {
  const { href, locale, t } = useI18n();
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
    const sorted = sortCulturesByRelevantDate(formatCultureData([...savedCultures], locale), getKoreaDateStartIso());
    const isEnded = (culture: FormattedCultureListItem) =>
      getCultureTimingStatus(culture.startDate, culture.endDate)?.variant === 'ended';
    return { current: sorted.filter(culture => !isEnded(culture)), ended: sorted.filter(isEnded) };
  }, [locale, savedCultures]);

  return (
    <div className='flex h-full flex-col bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]'>
      <div className='min-h-0 flex-1 overflow-y-auto'>
        <div className='mx-auto max-w-[90rem] px-4 pb-16 pt-[4.75rem] sm:px-6 sm:pt-24 lg:px-8 lg:pt-28'>
          <h1 className='text-[clamp(2.1rem,9.4vw,2.75rem)] font-extrabold leading-[1.2] tracking-[-0.045em] sm:text-5xl lg:text-[3.75rem]'>
            {t('찜한 행사', 'Saved events')}
          </h1>
          <p className='mt-3 max-w-[52ch] text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base'>
            {t(
              '가까운 일정부터 보여드려요. 찜은 로그인 없이 이 브라우저에만 저장되며, 브라우저 데이터를 지우거나 오래 방문하지 않으면 사라질 수 있어요.',
              'Soonest first. Saved events are kept in this browser only, with no sign-in, and can disappear if you clear browser data or stay away for long.'
            )}
          </p>

          {!isMounted ? (
            <p role='status' className='py-16 text-center text-sm text-[var(--color-text-secondary)]'>
              {t('찜한 행사를 불러오는 중입니다.', 'Loading your saved events.')}
            </p>
          ) : savedCultures.length === 0 ? (
            <div className='mt-8'>
              <PosterNotice
                lettering={t('아직\n빈 벽', 'Blank\nwall')}
                title={t('아직 찜한 행사가 없습니다', 'No saved events yet')}
              >
                <p>
                  {t(
                    '가고 싶은 행사의 하트를 누르면 포스터가 여기에 붙어요.',
                    'Tap the heart on an event and its poster goes up here.'
                  )}
                </p>
                <PosterNoticeActions>
                  <Link href={href('/')} className={POSTER_NOTICE_ACTION}>
                    {t('행사 둘러보기', 'Browse events')}
                  </Link>
                </PosterNoticeActions>
              </PosterNotice>
            </div>
          ) : (
            <>
              {current.length > 0 && (
                <section aria-labelledby='saved-current-title' className='mt-10'>
                  <h2 id='saved-current-title' className='mb-4 text-xl font-extrabold'>
                    {t(`갈 수 있는 행사 ${current.length}개`, `You can still go (${current.length})`)}
                  </h2>
                  <CultureGrid cultures={current} />
                </section>
              )}
              {ended.length > 0 && (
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
            </>
          )}
        </div>
      </div>
      <BottomTabs active='saved' />
    </div>
  );
};

export default SavedCulturesView;
