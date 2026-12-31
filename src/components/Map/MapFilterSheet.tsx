'use client';

import BottomDialog from '@/components/Common/BottomDialog';
import { MapFilterControls } from '@/components/Map/MapControls';
import type { MapDashboardViewModel } from '@/components/Map/mapDashboardModel';
import { useSideMenu } from '@/context/SideMenuContext';
import { useI18n } from '@/i18n/useI18n';

import type { RefObject } from 'react';

import { Menu } from 'lucide-react';

interface MapFilterSheetProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  model: MapDashboardViewModel;
}

/** Filters over the full map. The menu is reached from here because the map has no header on phones. */
const MapFilterSheet = ({ dialogRef, model: { actions, filters } }: MapFilterSheetProps) => {
  const { t } = useI18n();
  const { openSideMenu } = useSideMenu();
  const close = () => dialogRef.current?.close();

  return (
    <BottomDialog dialogRef={dialogRef} title={t('지도 필터', 'Map filters')}>
      <MapFilterControls
        category={filters.category}
        freeOnly={filters.freeOnly}
        period={filters.period}
        region={filters.region}
        regionOptions={filters.regionOptions}
        onCategoryChange={actions.onCategoryChange}
        onFreeOnlyChange={actions.onFreeOnlyChange}
        onPeriodChange={actions.onPeriodChange}
        onRegionChange={actions.onRegionChange}
      />
      <div className='flex items-center gap-2'>
        <button
          type='button'
          aria-label={t('사이드메뉴 열기', 'Open menu')}
          onClick={() => {
            close();
            openSideMenu();
          }}
          className='!flex items-center gap-1.5 border border-[var(--color-border-primary)] px-4 text-sm font-bold'
        >
          <Menu aria-hidden='true' size={16} />
          {t('메뉴', 'Menu')}
        </button>
        {filters.hasActiveFilters && (
          <button type='button' onClick={actions.onResetFilters} className='px-3 text-sm font-bold underline underline-offset-4'>
            {t('초기화', 'Reset')}
          </button>
        )}
        <button type='button' onClick={close} className='walk-action ml-auto px-6 text-sm font-bold'>
          {t('완료', 'Done')}
        </button>
      </div>
    </BottomDialog>
  );
};

export default MapFilterSheet;
