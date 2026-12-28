'use client';

import Button from '@/components/Common/Button';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';

interface AppErrorFallbackProps {
  retry: () => void;
  fullScreen?: boolean;
}

const AppErrorFallback = ({ retry, fullScreen = false }: AppErrorFallbackProps) => {
  const { href, t } = useI18n();
  return (
    <section
      aria-labelledby='app-error-title'
      className={`grid ${fullScreen ? 'min-h-dvh' : 'min-h-[60dvh]'} place-content-center px-4 py-12 text-center`}
      role='alert'
    >
      <div className='mx-auto w-full max-w-xl border border-[var(--color-border-primary)] bg-[var(--color-surface-primary)] px-6 py-10 sm:px-10'>
        <p className='mb-2 text-sm font-semibold text-[var(--color-brand-primary)]'>
          {t('일시적인 오류', 'Temporary problem')}
        </p>
        <h1 id='app-error-title' className='text-2xl font-bold text-[var(--color-text-primary)]'>
          {t('페이지를 표시할 수 없습니다.', 'This page cannot be shown.')}
        </h1>
        <p className='mx-auto mt-3 max-w-lg text-sm leading-6 text-[var(--color-text-secondary)]'>
          {t(
            '잠시 문제가 발생했습니다. 다시 시도하거나 홈으로 이동해주세요.',
            'Something went wrong. Try again, or go to the home page.'
          )}
        </p>
        <div className='mt-7 flex flex-wrap items-center justify-center gap-3'>
          <Button ariaLabel={t('다시 시도', 'Try again')} onClick={retry}>
            {t('다시 시도', 'Try again')}
          </Button>
          <Link
            className='inline-flex min-h-11 items-center justify-center px-4 text-sm font-semibold text-[var(--color-text-primary)] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]'
            href={href('/')}
          >
            {t('홈으로 이동', 'Go to home')}
          </Link>
        </div>
      </div>
    </section>
  );
};

export default AppErrorFallback;
