'use client';

import BottomDialog from '@/components/Common/BottomDialog';
import { FilterSelect } from '@/components/Common/filters/FilterSelect';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import { CULTURE_CATEGORY_OPTIONS, type CultureCategoryKey } from '@/utils/cultureCategory';
import { CULTURE_PERIOD_OPTIONS, type CulturePeriodKey, isCulturePeriodKey } from '@/utils/culturePeriod';

import React, { useEffect, useRef, useState } from 'react';

import { Search, SlidersHorizontal, X } from 'lucide-react';

interface FeedHeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onClearSearch: () => void;
  selectedCategory: CultureCategoryKey;
  onSelectCategory: (category: CultureCategoryKey) => void;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
  regionOptions: string[];
  period: CulturePeriodKey;
  onSelectPeriod: (period: CulturePeriodKey) => void;
}

const FeedHeader = ({
  searchQuery,
  onSearchChange,
  onClearSearch,
  selectedCategory,
  onSelectCategory,
  selectedRegion,
  onSelectRegion,
  regionOptions,
  period,
  onSelectPeriod,
}: FeedHeaderProps) => {
  const { locale, t } = useI18n();
  const [inputValue, setInputValue] = useState(searchQuery);
  const filterDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearchChange(inputValue.trim());
    (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    onSearchChange(value);
  };

  const handleClear = () => {
    setInputValue('');
    onClearSearch();
  };

  // A selected region stays listed even when the current results no longer contain it.
  const regions =
    selectedRegion === 'all' || regionOptions.includes(selectedRegion)
      ? regionOptions
      : [...regionOptions, selectedRegion];

  const periodSelect = (
    <FilterSelect
      label={t('날짜 필터', 'Date filter')}
      value={period}
      options={CULTURE_PERIOD_OPTIONS.map(({ key, label, labelEn }) => ({
        value: key,
        label: key === 'all' ? t('모든 날짜', 'Any date') : t(label, labelEn),
      }))}
      onChange={value => {
        if (isCulturePeriodKey(value)) onSelectPeriod(value);
      }}
    />
  );
  const regionSelect = (
    <FilterSelect
      label={t('지역 필터', 'Area filter')}
      value={selectedRegion}
      options={[
        { value: 'all', label: t('전국', 'Korea') },
        ...regions.map(region => ({ value: region, label: formatRegionName(region, locale) })),
      ]}
      onChange={onSelectRegion}
    />
  );
  const categorySelect = (
    <FilterSelect
      label={t('카테고리 필터', 'Type filter')}
      value={selectedCategory}
      options={CULTURE_CATEGORY_OPTIONS.map(({ key, label, labelEn }) => ({
        value: key,
        label: key === 'all' ? t('모든 행사', 'All events') : t(label, labelEn),
      }))}
      onChange={value => {
        const option = CULTURE_CATEGORY_OPTIONS.find(({ key }) => key === value);
        if (option) onSelectCategory(option.key);
      }}
    />
  );

  const selects = (
    <>
      {regionSelect}
      {periodSelect}
      {categorySelect}
    </>
  );
  // What only the pickers set. Chips under the search already show the rest.
  const hasPickedFilter = selectedRegion !== 'all' || period === 'month';

  return (
    <header className='explore-frame explore-heading'>
      <h1 className='walk-title' aria-label={t('전국 문화행사 둘러보기', 'Browse events across Korea')}>
        {t('오늘, 어디로 걸을까요?', 'Where to today?')}
      </h1>
      <div className='walk-search'>
        <div role='group' aria-label={t('행사 조건', 'Event filters')} className='walk-search-pickers'>
          {selects}
        </div>
        <form
          onSubmit={handleSubmit}
          role='search'
          className='flex h-12 w-full items-center pl-4 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--color-focus-ring)]'
        >
          <label htmlFor='feed-search-input' className='sr-only'>
            {t('문화행사 검색', 'Search events')}
          </label>
          <Search aria-hidden='true' className='size-5 shrink-0' strokeWidth={2.4} />
          <input
            id='feed-search-input'
            type='text'
            value={inputValue}
            onChange={handleInputChange}
            placeholder={t('행사, 장소, 지역 검색', 'Search events, venues, areas')}
            enterKeyHint='search'
            className='h-full min-w-0 flex-1 bg-transparent px-2.5 text-base font-medium text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none'
            autoComplete='off'
            spellCheck={false}
          />
          {inputValue && (
            <button
              type='button'
              onClick={handleClear}
              className='flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--color-surface-secondary)]'
              aria-label={t('검색어 지우기', 'Clear search')}
            >
              <X aria-hidden='true' className='size-5' strokeWidth={2.4} />
            </button>
          )}
        </form>
        <button
          type='button'
          onClick={() => filterDialogRef.current?.showModal()}
          className='walk-search-filter map-round-button'
          data-active={hasPickedFilter || undefined}
          aria-label={t('검색 필터', 'Search filters')}
          aria-haspopup='dialog'
        >
          <SlidersHorizontal aria-hidden='true' className='size-5' strokeWidth={2.2} />
        </button>
      </div>
      <BottomDialog dialogRef={filterDialogRef} title={t('검색 필터', 'Search filters')}>
        <div className='walk-search-sheet flex flex-col gap-2'>{selects}</div>
        <button type='button' onClick={() => filterDialogRef.current?.close()} className='walk-action text-sm font-bold'>
          {t('완료', 'Done')}
        </button>
      </BottomDialog>
    </header>
  );
};

export default React.memo(FeedHeader);
