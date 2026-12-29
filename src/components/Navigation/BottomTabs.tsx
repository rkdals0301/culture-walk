'use client';

import FloatingMapButton from '@/components/Feed/FloatingMapButton';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';

import clsx from 'clsx';

interface BottomTabsProps {
  active: 'feed' | 'map' | 'saved';
}

const TAB_CLASS_NAME =
  'flex min-h-14 items-center justify-center text-base font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-[var(--color-focus-ring)]';
const ACTIVE_CLASS_NAME = 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] focus-visible:[outline-color:currentColor]';
const IDLE_CLASS_NAME = 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-chip)]';

/** Phones and tablets switch views here. Desktop uses the header. */
const BottomTabs = ({ active }: BottomTabsProps) => {
  const { href, t } = useI18n();
  return (
    <nav
      aria-label={t('화면 전환', 'Switch view')}
      className='z-40 grid shrink-0 grid-cols-3 border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] pb-[env(safe-area-inset-bottom,0px)] lg:hidden'
    >
      <Link
        href={href('/')}
        aria-current={active === 'feed' ? 'page' : undefined}
        className={clsx(TAB_CLASS_NAME, active === 'feed' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
      >
        {t('행사', 'Events')}
      </Link>
      {active === 'map' ? (
        <span aria-current='page' className={clsx(TAB_CLASS_NAME, ACTIVE_CLASS_NAME)}>
          {t('지도', 'Map')}
        </span>
      ) : (
        <FloatingMapButton className={clsx(TAB_CLASS_NAME, IDLE_CLASS_NAME)}>{t('지도', 'Map')}</FloatingMapButton>
      )}
      <Link
        href={href('/saved')}
        aria-current={active === 'saved' ? 'page' : undefined}
        className={clsx(TAB_CLASS_NAME, active === 'saved' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
      >
        {t('찜', 'Saved')}
      </Link>
    </nav>
  );
};

export default BottomTabs;
