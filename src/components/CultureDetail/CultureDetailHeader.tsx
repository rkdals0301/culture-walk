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
      <div className='mx-auto flex h-14 max-w-[90rem] items-center justify-between px-4 sm:px-6 lg:px-8'>
        <button
          type='button'
          onClick={handleBack}
          aria-label={t('이전 페이지로 돌아가기', 'Go back')}
          className='-ml-3 flex size-11 items-center justify-center text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
        >
          <ArrowLeft className='size-5' strokeWidth={1.8} />
        </button>

        <WalkMark />
        <div className='hidden min-w-0 flex-1 items-center justify-center px-4 sm:flex'>
          <span className='truncate text-[0.9375rem] font-semibold text-[var(--color-text-secondary)] sm:text-sm'>
            {culture.title}
          </span>
        </div>

        <div className='flex items-center gap-1'>
          <SaveCultureButton culture={culture} variant='header' />
          <button
            type='button'
            onClick={handleShare}
            aria-label={t('행사 링크 공유하기', 'Share this event')}
            className='flex size-11 items-center justify-center text-[var(--color-text-primary)] transition hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95'
          >
            <Share2 className='size-5' strokeWidth={2} />
          </button>
          <LanguageLink />
          <ThemeToggleButton />
        </div>
      </div>
    </header>
  );
};

export default CultureDetailHeader;
