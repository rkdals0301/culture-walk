'use client';

import { WalkMark } from '@/components/Common/WalkMark';
import SaveCultureButton from '@/components/Common/SaveCultureButton';
import LanguageLink from '@/components/Navigation/LanguageLink';
import ThemeToggleButton from '@/components/Theme/ThemeToggleButton';
import { useI18n } from '@/i18n/useI18n';
import type { FormattedCultureDetail } from '@/types/culture';
import { SITE_NAME_EN } from '@/utils/siteMetadata';

import { useCallback } from 'react';
import { toast } from 'react-toastify';

import { useRouter } from 'next/navigation';

import { ArrowLeft, Share2 } from 'lucide-react';

interface CultureDetailHeaderProps {
  culture: FormattedCultureDetail;
}

const CultureDetailHeader = ({ culture }: CultureDetailHeaderProps) => {
  const { href, t } = useI18n();
  const router = useRouter();

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(href('/'));
    }
  }, [href, router]);

  const handleShare = useCallback(async () => {
    const shareData = {
      title: `${culture.title} | ${t('문화산책', SITE_NAME_EN)}`,
      text: `${culture.title} - ${culture.displayDate} (${culture.displayPlace})`,
      url: typeof window !== 'undefined' ? window.location.href : '',
    };

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if ((error as Error).name !== 'AbortError') toast.error(t('공유에 실패했습니다.', 'Could not share.'));
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t('행사 링크가 복사되었습니다.', 'Link copied.'));
    } catch {
      toast.error(t('링크 복사에 실패했습니다.', 'Could not copy the link.'));
    }
  }, [culture.displayDate, culture.displayPlace, culture.title, t]);

  return (
    <header className='walk-bar safe-area-header-offset sticky top-0 z-40 bg-[var(--color-surface-primary)] transition-colors'>
      <div className='mx-auto grid h-14 max-w-[90rem] grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] items-center px-4 sm:px-6 lg:flex lg:justify-between lg:px-8'>
        <button
          type='button'
          onClick={handleBack}
          aria-label={t('이전 페이지로 돌아가기', 'Go back')}
          className='-ml-3 flex size-11 items-center justify-center rounded-full text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
        >
          <ArrowLeft className='size-5' strokeWidth={1.8} />
        </button>

        <span className='truncate text-center text-base font-extrabold lg:hidden'>{t('상세 정보', 'Details')}</span>
        <span className='hidden lg:inline-flex'>
          <WalkMark />
        </span>
        <div className='hidden min-w-0 flex-1 items-center justify-center px-4 lg:flex'>
          <span className='truncate text-[0.9375rem] font-semibold text-[var(--color-text-secondary)] sm:text-sm'>
            {culture.title}
          </span>
        </div>

        <div className='-mr-3 flex items-center justify-end lg:gap-1'>
          <button
            type='button'
            onClick={handleShare}
            aria-label={t('행사 링크 공유하기', 'Share this event')}
            className='flex size-11 items-center justify-center rounded-full text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
          >
            <Share2 className='size-5' strokeWidth={2} />
          </button>
          <SaveCultureButton culture={culture} variant='header' />
          <div className='walk-bar-tools hidden items-center lg:flex'>
            <LanguageLink />
            <ThemeToggleButton />
          </div>
        </div>
      </div>
    </header>
  );
};

export default CultureDetailHeader;
