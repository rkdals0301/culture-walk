'use client';

import GoogleAdSlot from '@/components/Ads/GoogleAdSlot';
import { LocationToggle } from '@/components/Common/FilterControls';
import { MapFilterControls, MapSortControl } from '@/components/Map/MapControls';
import MapListPanelContent from '@/components/Map/MapListPanelContent';
import MapResultSummary from '@/components/Map/MapResultSummary';
import MapSearchField from '@/components/Map/MapSearchField';
import type { MapDashboardViewModel } from '@/components/Map/mapDashboardModel';
import { useI18n } from '@/i18n/useI18n';

import { List, X } from 'lucide-react';

const ADSENSE_MAP_PANEL_SLOT = process.env.NEXT_PUBLIC_ADSENSE_SLOT_MAP_PANEL;

interface MapDesktopDashboardProps {
  isDesktopPanelCollapsed: boolean;
  model: MapDashboardViewModel;
  setIsDesktopPanelCollapsed: (collapsed: boolean) => void;
}

const MapDesktopDashboard = ({
  isDesktopPanelCollapsed,
  model,
  setIsDesktopPanelCollapsed,
}: MapDesktopDashboardProps) => {
  const { t } = useI18n();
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
  if (isDesktopPanelCollapsed) {
    return (
      <aside
        data-keeps-detail-open
        className='walk-rounded pointer-events-auto absolute left-4 top-[calc(var(--map-header-height)+1rem)] z-30 hidden w-[420px] max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-[var(--radius-panel)] border border-[var(--color-border-primary)] bg-[var(--color-surface-primary)] p-3.5 transition-all duration-200 md:flex'
        aria-label={t('문화행사 빠른 검색', 'Quick event search')}
      >
        <div className='flex items-center gap-2'>
          <div className='min-w-0 flex-1'>
            <MapSearchField id='map-search-input-collapsed' value={searchQuery} onChange={setSearchQuery} compact />
          </div>
          <button
            type='button'
            onClick={() => setIsDesktopPanelCollapsed(false)}
            className='inline-flex h-10 shrink-0 items-center gap-1.5 border border-[var(--color-border-primary)] bg-[var(--color-brand-primary)] px-3 text-sm font-bold text-[var(--color-brand-on-primary)] transition hover:opacity-95 active:scale-95'
            title={t('행사 목록 펼치기', 'Open the event list')}
          >
            <List aria-hidden='true' className='size-4' />
            <span>{t('목록', 'List')}</span>
            <span className='bg-black/20 px-1.5 py-0.5 text-sm font-bold dark:bg-white/20'>
              {(isClustered ? totalCount : viewportCount).toLocaleString()}
            </span>
          </button>
        </div>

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

        <div className='flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--color-border-primary)] pt-2 text-xs'>
          <div className='flex items-center gap-1.5'>
            <MapSortControl
              mode={mapSortMode}
              hasLocation={Boolean(currentLocation)}
              isLocating={isLocating}
              onChange={handleSortChange}
              size='sm'
            />
            <LocationToggle
              isActive={Boolean(currentLocation)}
              isLocating={isLocating}
              onToggle={handleLocationToggle}
              size='sm'
            />
          </div>
          {hasActiveFilters && (
            <button
              type='button'
              onClick={resetMapFilters}
              className='h-8 px-2 text-sm font-bold text-[var(--color-brand-primary)] transition-colors hover:bg-[var(--color-surface-chip)]'
              aria-label={t('필터 조건 초기화', 'Reset filters')}
            >
              {t('초기화', 'Reset')}
            </button>
          )}
        </div>
      </aside>
    );
  }

  return (
    <aside
      data-keeps-detail-open
      className='walk-rounded pointer-events-auto absolute bottom-4 left-4 top-[calc(var(--map-header-height)+1rem)] z-30 hidden w-[420px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--color-border-primary)] bg-[var(--color-surface-primary)] transition-all duration-300 md:flex'
      aria-label={t('문화행사 탐색 패널', 'Event browser')}
    >
      <div className='shrink-0 border-b border-[var(--color-border-primary)] p-4'>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex items-center gap-2'>
            <h2 className='text-base font-bold tracking-tight text-[var(--color-text-primary)]'>
              {t('행사 목록', 'Events')}
            </h2>
            <span className='bg-[var(--color-surface-chip)] px-2.5 py-0.5 text-sm font-bold text-[var(--color-brand-primary)]'>
              {(isClustered ? totalCount : viewportCount).toLocaleString()}
              {t('개', '')}
            </span>
          </div>
          <button
            type='button'
            onClick={() => setIsDesktopPanelCollapsed(true)}
            className='soft-chip flex size-8 items-center justify-center text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-chip)] hover:text-[var(--color-text-primary)] active:scale-95'
            aria-label={t('목록 접고 전체 지도 보기', 'Hide the list and show the full map')}
            title={t('목록 접고 전체 지도 보기', 'Hide the list and show the full map')}
          >
            <X className='size-4' />
          </button>
        </div>

        <div className='mt-3'>
          <MapSearchField id='map-search-input' value={searchQuery} onChange={setSearchQuery} />
        </div>

        <div className='mt-2.5'>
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

        <div className='mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--color-border-primary)] pt-2.5 text-xs'>
          <div className='flex items-center gap-1.5'>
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
        </div>

        {ADSENSE_MAP_PANEL_SLOT && (
          <div className='mt-2.5 border-t border-[var(--color-border-primary)] pt-2.5'>
            <GoogleAdSlot slot={ADSENSE_MAP_PANEL_SLOT} className='min-h-[60px]' />
          </div>
        )}
      </div>

      <div className='min-h-0 flex-1 px-1 py-1'>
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
    </aside>
  );
};

export default MapDesktopDashboard;
