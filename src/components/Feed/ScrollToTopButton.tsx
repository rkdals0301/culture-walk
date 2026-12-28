'use client';

import { useI18n } from '@/i18n/useI18n';

import React from 'react';

import { ArrowUp } from 'lucide-react';

interface ScrollToTopButtonProps {
  visible: boolean;
  onClick: () => void;
  className?: string;
}

const ScrollToTopButton = ({ visible, onClick, className = '' }: ScrollToTopButtonProps) => {
  const { t } = useI18n();
  return (
    <button
      type='button'
      onClick={onClick}
      tabIndex={visible ? 0 : -1}
      aria-label={t('맨 위로 스크롤', 'Back to top')}
      title={t('맨 위로 스크롤', 'Back to top')}
      className={`pointer-events-auto flex size-12 items-center justify-center bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] transition duration-200 hover:bg-[var(--color-brand-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] ${
        visible ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      } ${className}`}
    >
      <ArrowUp className='size-5' strokeWidth={2.2} />
    </button>
  );
};

export default React.memo(ScrollToTopButton);
