'use client';

import FloatingMapButton from '@/components/Feed/FloatingMapButton';
import { useI18n } from '@/i18n/useI18n';

import Link from 'next/link';

import clsx from 'clsx';
import { CalendarDays, MapPin, Heart } from 'lucide-react';

interface BottomTabsProps {
  active: 'feed' | 'map' | 'saved';
}

const TAB_CLASS_NAME = 'walk-tab';
const ACTIVE_CLASS_NAME = 'walk-tab-active';
const IDLE_CLASS_NAME = 'hover:bg-[var(--color-surface-chip)]';

/**
 * Phones and tablets switch views here. Desktop uses the header.
 * Lists let the capsule float over their content; the map keeps it on its own strip.
 */
const BottomTabs = ({ active }: BottomTabsProps) => {
  const { href, t } = useI18n();
  return (
    <nav
      aria-label={t('화면 전환', 'Switch view')}
      className={clsx('walk-dock lg:hidden', active === 'map' && 'walk-dock-solid')}
    >
      <div className='walk-dock-bar'>
      <Link
        href={href('/')}
        prefetch={false}
        aria-current={active === 'feed' ? 'page' : undefined}
        className={clsx(TAB_CLASS_NAME, active === 'feed' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
      >
        <CalendarDays aria-hidden='true' size={20} />{t('행사', 'Events')}
      </Link>
      {active === 'map' ? (
        <span aria-current='page' className={clsx(TAB_CLASS_NAME, ACTIVE_CLASS_NAME)}>
          <MapPin aria-hidden='true' size={20} />{t('지도', 'Map')}
        </span>
      ) : (
        <FloatingMapButton className={clsx(TAB_CLASS_NAME, IDLE_CLASS_NAME)}><MapPin aria-hidden='true' size={20} />{t('지도', 'Map')}</FloatingMapButton>
      )}
      <Link
        href={href('/saved')}
        prefetch={false}
        aria-current={active === 'saved' ? 'page' : undefined}
        className={clsx(TAB_CLASS_NAME, active === 'saved' ? ACTIVE_CLASS_NAME : IDLE_CLASS_NAME)}
      >
        <Heart aria-hidden='true' size={20} />{t('찜', 'Saved')}
      </Link>
      </div>
    </nav>
  );
};

export default BottomTabs;
