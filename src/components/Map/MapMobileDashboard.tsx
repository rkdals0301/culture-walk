'use client';

import { LocationToggle } from '@/components/Common/FilterControls';
import FilterChip from '@/components/Common/FilterChip';
import MapCardRail from '@/components/Map/MapCardRail';
import { MapFilterControls, MapSortControl } from '@/components/Map/MapControls';
import MapFilterSheet from '@/components/Map/MapFilterSheet';
import MapListPanelContent from '@/components/Map/MapListPanelContent';
import MapResultSummary from '@/components/Map/MapResultSummary';
import MapSearchField from '@/components/Map/MapSearchField';
import type { MapDashboardViewModel } from '@/components/Map/mapDashboardModel';
import { useAutoLocate } from '@/hooks/useAutoLocate';
import { useSwipeDismiss } from '@/hooks/useSwipeDismiss';
import { useI18n } from '@/i18n/useI18n';

import { useRef } from 'react';

import Link from 'next/link';

import clsx from 'clsx';
import { ArrowLeft, ChevronDown, ChevronUp, List, ListFilter, LocateFixed, MapPinned, SlidersHorizontal } from 'lucide-react';

interface MapMobileDashboardProps {
  isMobileFiltersOpen: boolean;
  isMobileSheetVisible: boolean;
  model: MapDashboardViewModel;
  setIsMobileFiltersOpen: (value: boolean | ((current: boolean) => boolean)) => void;
  setIsMobileSheetVisible: (visible: boolean) => void;
  mapUnavailable: boolean;
  focusedId: number | null;
}

const MapMobileDashboard = ({
  isMobileFiltersOpen,
  isMobileSheetVisible,
  model,
  setIsMobileFiltersOpen,
  setIsMobileSheetVisible,
  mapUnavailable,
  focusedId,
}: MapMobileDashboardProps) => {
  const { href, t } = useI18n();
  const filterDialogRef = useRef<HTMLDialogElement>(null);
  const openFilters = () => filterDialogRef.current?.showModal();
  useAutoLocate();
  const listSheetRef = useRef<HTMLElement>(null);
  const swipeToHideList = useSwipeDismiss('y', () => setIsMobileSheetVisible(false), listSheetRef);
  const {
    actions: {
      onCategoryChange: handleCategoryChange,
      onFocusCultureHandled,
      onFreeOnlyChange: handleFreeOnlyChange,
      onLocationToggle: handleLocationToggle,
      onOpenCulture: handleOpenCulture,
      onPeriodChange: handlePeriodChange,
      onRegionChange: handleRegionChange,
      onResetFilters: resetMapFilters,
      onRetry,
      onScrollPositionChange: setMapListScrollTop,
      onSearchChange: setSearchQuery,
      onSortChange: handleSortChange,
    },
    filters: {
      activeFilterLabels,
      category: mapCategory,
      currentLocation,
      filterMotionKey,
      freeOnly: mapFreeOnly,
      hasActiveFilters,
      isFilterPending,
      isLocating,
      period: mapPeriod,
      region: mapRegion,
      regionOptions,
      searchQuery,
      sortMode: mapSortMode,
    },
    list: {
      cultures: visibleCultures,
      error,
      focusCultureId,
      isClustered,
      isLoading,
      scrollTop: mapListScrollTop,
      selectedCultureId,
      totalCount,
      viewportCount,
    },
  } = model;

  const listLabel =
    isLoading || error
      ? t('행사 목록 보기', 'Show event list')
      : isClustered
        ? t(`전체 ${totalCount.toLocaleString()}개 목록 보기`, `Show all ${totalCount.toLocaleString()} events`)
        : t(`현재 영역 ${viewportCount.toLocaleString()}개 보기`, `Show ${viewportCount.toLocaleString()} in this area`);

  return (
    <div
      className={clsx(
        'pointer-events-none flex h-full w-full flex-col md:hidden',
        isMobileSheetVisible ? 'pt-[calc(3rem+env(safe-area-inset-top,0px))]' : 'pt-[env(safe-area-inset-top,0px)]'
      )}
    >
      {isMobileSheetVisible ? (
        <section
          ref={listSheetRef}
          className='walk-rounded surface-panel rounded-t-[1.5rem] pointer-events-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden border-x-0 border-b-0 bg-[var(--color-surface-primary)] text-[var(--color-text-primary)]'
          aria-busy={isFilterPending || isLoading}
        >
          <button
            type='button'
            {...swipeToHideList}
            className='flex w-full shrink-0 touch-none cursor-grab items-center justify-center pb-1 pt-2.5 active:cursor-grabbing [@media(max-height:420px)]:hidden'
            onClick={() => setIsMobileSheetVisible(false)}
            aria-label={t('행사 목록 접고 지도 보기', 'Hide the event list and show the map')}
          >
            <div className='bg-[var(--color-text-tertiary)]/35 hover:bg-[var(--color-text-tertiary)]/60 h-1.5 w-10 rounded-full transition-colors' />
          </button>

          <div className='max-h-[65%] shrink-0 overflow-y-auto border-b border-[var(--color-border-primary)] px-4 pb-2.5 pt-1 [@media(max-height:420px)]:max-h-[50%]'>
            <div className='flex touch-none items-center justify-between gap-3' {...swipeToHideList}>
              <div className='flex min-w-0 flex-wrap items-center gap-x-2'>
                <h3 className='text-xl font-extrabold text-[var(--color-text-primary)]'>{t('행사 목록', 'Events')}</h3>
                {!isLoading && !error && (
                  <span className='text-xl font-extrabold tabular-nums'>
                    {(isClustered ? totalCount : viewportCount).toLocaleString()}
                    {t('개', '')}
                  </span>
                )}
              </div>
              <button
                type='button'
                onClick={() => setIsMobileSheetVisible(false)}
                className='inline-flex min-h-11 shrink-0 items-center gap-1.5 border border-[var(--color-border-primary)] bg-[var(--color-surface-chip)] px-3.5 text-sm font-bold text-[var(--color-text-primary)] transition hover:bg-[var(--color-interactive-hover)] active:scale-[0.98]'
                aria-label={t('목록 접고 지도 보기', 'Hide the list and show the map')}
              >
                <MapPinned aria-hidden='true' className='size-4 text-[var(--color-brand-primary)]' strokeWidth={2.2} />
                <span>{t('지도 보기', 'Map')}</span>
              </button>
            </div>

            <MapResultSummary
              visibleCount={viewportCount}
              totalCount={totalCount}
              isClustered={isClustered}
              activeFilterLabels={activeFilterLabels}
              hasActiveFilters={hasActiveFilters}
              isLoading={isLoading}
              onReset={resetMapFilters}
              compact
            />

            <div className='mt-2'>
              <MapSearchField id='map-search-input-mobile' value={searchQuery} onChange={setSearchQuery} compact />
            </div>

            <div className='mt-2 flex flex-wrap items-center justify-between gap-1.5'>
              <button
                type='button'
                onClick={() => setIsMobileFiltersOpen(current => !current)}
                aria-expanded={isMobileFiltersOpen}
                aria-controls='map-mobile-filters'
                className={clsx(
                  'walk-pill flex min-h-11 shrink-0 items-center gap-1 border px-3 text-[0.8125rem] font-bold transition-all duration-150',
                  isMobileFiltersOpen || hasActiveFilters
                    ? 'border-[var(--color-selected-border)] bg-[var(--color-selected-bg)] text-[var(--color-selected-text)]'
                    : 'border-transparent bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <ListFilter aria-hidden='true' className='size-3.5' strokeWidth={2} />
                <span>{t('필터', 'Filters')}</span>
                {activeFilterLabels.length > 0 && (
                  <span className='flex size-4.5 min-w-[18px] items-center justify-center bg-[var(--color-selected-text)] px-1 text-sm font-bold text-[var(--color-selected-bg)]'>
                    {activeFilterLabels.length}
                  </span>
                )}
                <ChevronUp
                  aria-hidden='true'
                  className={clsx('size-3.5 transition-transform duration-150', !isMobileFiltersOpen && 'rotate-180')}
                  strokeWidth={2.2}
                />
              </button>

              <div className='flex shrink-0 items-center gap-1.5'>
                <MapSortControl
                  mode={mapSortMode}
                  hasLocation={Boolean(currentLocation)}
                  isLocating={isLocating}
                  onChange={handleSortChange}
                />
                <LocationToggle
                  isActive={Boolean(currentLocation)}
                  isLocating={isLocating}
                  onToggle={handleLocationToggle}
                  size='sm'
                />
              </div>
            </div>

            {isMobileFiltersOpen && (
              <div id='map-mobile-filters' className='mt-2.5'>
                <MapFilterControls
                  category={mapCategory}
                  freeOnly={mapFreeOnly}
                  period={mapPeriod}
                  region={mapRegion}
                  regionOptions={regionOptions}
                  onCategoryChange={handleCategoryChange}
                  onFreeOnlyChange={handleFreeOnlyChange}
                  onPeriodChange={handlePeriodChange}
                  onRegionChange={handleRegionChange}
                />
              </div>
            )}
          </div>

          <div className='min-h-0 flex-1 px-1 pb-1 pt-1'>
            <div
              key={filterMotionKey}
              className='map-filter-results h-full min-h-0'
              data-filter-pending={isFilterPending ? 'true' : undefined}
              aria-busy={isFilterPending}
            >
              <MapListPanelContent
                cultures={visibleCultures}
                currentLocation={currentLocation}
                error={error}
                focusCultureId={focusCultureId}
                hasActiveFilters={hasActiveFilters}
                initialScrollTop={mapListScrollTop}
                isClustered={isClustered}
                isLoading={isLoading}
                onItemClick={handleOpenCulture}
                onFocusCultureHandled={onFocusCultureHandled}
                onResetFilters={resetMapFilters}
                onRetry={onRetry}
                onScrollPositionChange={setMapListScrollTop}
                selectedCultureId={selectedCultureId}
              />
            </div>
          </div>
        </section>
      ) : !mapUnavailable && (
        <>
          <div className='map-quick-search pointer-events-auto'>
            <div className='min-w-0 flex-1'>
              <MapSearchField
                id='map-quick-search'
                value={searchQuery}
                onChange={setSearchQuery}
                leading={
                  <Link
                    href={href('/')}
                    prefetch={false}
                    className='-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full'
                    aria-label={t('둘러보기로 돌아가기', 'Back to events')}
                  >
                    <ArrowLeft aria-hidden='true' className='size-5' strokeWidth={2.2} />
                  </Link>
                }
              />
            </div>
            <button
              type='button'
              onClick={openFilters}
              className='map-round-button'
              data-active={hasActiveFilters || undefined}
              aria-label={t('지도 필터', 'Map filters')}
              aria-haspopup='dialog'
            >
              <SlidersHorizontal aria-hidden='true' className='size-5' strokeWidth={2.2} />
            </button>
          </div>

          <div className='map-card-dock mt-auto'>
            <div className='walk-chip-rail pointer-events-auto px-3'>
              <FilterChip
                className='map-chip'
                onClick={handleLocationToggle}
                aria-label={
                  isLocating
                    ? t('위치 확인 취소', 'Cancel location request')
                    : currentLocation
                      ? t('내 위치 해제', 'Stop using my location')
                      : t('내 위치 찾기', 'Find my location')
                }
              >
                <LocateFixed aria-hidden='true' className='size-4' strokeWidth={2.2} />
                {isLocating ? t('취소', 'Cancel') : t('내 위치', 'My location')}
              </FilterChip>
              <FilterChip className='map-chip !ml-auto' onClick={() => setIsMobileSheetVisible(true)}>
                <List aria-hidden='true' className='size-4' strokeWidth={2.2} />
                {listLabel}
              </FilterChip>
              <FilterChip className='map-chip' onClick={openFilters} aria-haspopup='dialog'>
                {t('필터', 'Filters')}
                {activeFilterLabels.length > 0 && <span className='tabular-nums'>{activeFilterLabels.length}</span>}
                <ChevronDown aria-hidden='true' className='size-4' strokeWidth={2.2} />
              </FilterChip>
            </div>
            {/* A zoomed-out map has no "nearby" to offer, so the cards wait until it is closer. */}
            {!isClustered && !isLoading && !error && (
              <MapCardRail
                cultures={visibleCultures}
                currentLocation={currentLocation}
                focusedId={focusedId}
                onOpenCulture={handleOpenCulture}
              />
            )}
          </div>
          <MapFilterSheet dialogRef={filterDialogRef} model={model} />
        </>
      )}
    </div>
  );
};

export default MapMobileDashboard;
