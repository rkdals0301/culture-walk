'use client';

import FloatingMapButton from '@/components/Feed/FloatingMapButton';

import Link from 'next/link';

import clsx from 'clsx';

interface BottomTabsProps {
  active: 'feed' | 'map' | 'saved';
}

const TAB_CLASS_NAME =
  'flex min-h-14 items-center justify-center text-base font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-[var(--color-focus-ring)]';
const ACTIVE_CLASS_NAME = 'bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)]';
const IDLE_CLASS_NAME = 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-chip)]';

/** Phones and tablets switch views here. Desktop uses the header. */
const BottomTabs = ({ active }: BottomTabsProps) => (
  <nav
    aria-label='화면 전환'
    className='z-40 grid shrink-0 grid-cols-3 border-t-2 border-[var(--color-border-strong)] bg-[var(--color-surface-primary)] pb-[env(safe-area-inset-bottom,0px)] lg:hidden'
  >
    <Link
      href='/'
      aria-current={active === 'feed' ? 'page' : undefined}
      className={clsx(TAB_CLASS_NAME, active === 'feed' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
    >
      행사
    </Link>
    {active === 'map' ? (
      <span aria-current='page' className={clsx(TAB_CLASS_NAME, ACTIVE_CLASS_NAME)}>
        지도
      </span>
    ) : (
      <FloatingMapButton className={clsx(TAB_CLASS_NAME, IDLE_CLASS_NAME)}>지도</FloatingMapButton>
    )}
    <Link
      href='/saved'
      aria-current={active === 'saved' ? 'page' : undefined}
      className={clsx(TAB_CLASS_NAME, active === 'saved' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
    >
      찜
    </Link>
  </nav>
);

export default BottomTabs;
