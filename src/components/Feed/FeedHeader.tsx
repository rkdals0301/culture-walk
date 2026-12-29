'use client';

import { HeadlineSelect } from '@/components/Common/filters/HeadlineSelect';
import { formatRegionName } from '@/i18n/koreanNames';
import { useI18n } from '@/i18n/useI18n';
import { CULTURE_CATEGORY_OPTIONS, type CultureCategoryKey } from '@/utils/cultureCategory';
import { CULTURE_PERIOD_OPTIONS, type CulturePeriodKey, isCulturePeriodKey } from '@/utils/culturePeriod';

import React, { useEffect, useState } from 'react';

import { Search, X } from 'lucide-react';

interface FeedHeaderProps {
  totalCount: number;
  isCountReady: boolean;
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
  totalCount,
  isCountReady,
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
    <HeadlineSelect
      label={t('날짜 필터', 'Date filter')}
      value={period}
      options={CULTURE_PERIOD_OPTIONS.map(({ key, label, labelEn }) => ({
        value: key,
        label: key === 'all' ? t('앞으로', 'from now on') : t(label, labelEn.toLowerCase()),
      }))}
      onChange={value => {
        if (isCulturePeriodKey(value)) onSelectPeriod(value);
      }}
    />
  );
  const regionSelect = (
    <HeadlineSelect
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
    <HeadlineSelect
      label={t('카테고리 필터', 'Type filter')}
      value={selectedCategory}
      options={CULTURE_CATEGORY_OPTIONS.map(({ key, label, labelEn }) => ({
        value: key,
        label: key === 'all' ? t('모든 행사', 'events') : t(label, labelEn.toLowerCase()),
      }))}
      onChange={value => {
        const option = CULTURE_CATEGORY_OPTIONS.find(({ key }) => key === value);
        if (option) onSelectCategory(option.key);
      }}
    />
  );
  const count = (
    <span aria-live='polite' aria-atomic='true' className='tabular-nums'>
      {isCountReady && t(`${totalCount.toLocaleString('ko-KR')}개`, totalCount.toLocaleString('en-US'))}
    </span>
  );

  return (
    <header className='mx-auto max-w-[90rem] px-4 pb-3 pt-[calc(4.25rem+env(safe-area-inset-top,0px))] sm:px-6 sm:pb-6 sm:pt-[calc(6rem+env(safe-area-inset-top,0px))] lg:px-8 lg:pt-[calc(7rem+env(safe-area-inset-top,0px))]'>
      <h1 className='sr-only'>{t('전국 문화행사 둘러보기', 'Browse events across Korea')}</h1>
      <div className='flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12'>
        <div
          role='group'
          aria-label={t('행사 조건', 'Event filters')}
          className='text-balance text-[clamp(1.65rem,7.3vw,2.5rem)] font-extrabold leading-[1.24] tracking-[-0.045em] sm:text-5xl sm:leading-[1.3] lg:text-[3.75rem] lg:leading-[1.28]'
        >
          {locale === 'en' ? (
            <>
              <span className='block sm:inline'>
                {count} {categorySelect}
              </span>{' '}
              <span className='block sm:inline'>
                <span aria-hidden='true'>in </span>
                {regionSelect}
              </span>{' '}
              <span className='block sm:inline'>{periodSelect}</span>
            </>
          ) : (
            <>
              <span className='block sm:mr-[0.25em] sm:inline'>{periodSelect}</span>
              <span className='block sm:inline'>
                {regionSelect}
                <span aria-hidden='true'>에서 열리는 </span>
              </span>
              <span className='block sm:inline'>
                {categorySelect} {count}
              </span>
            </>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          role='search'
          className='flex h-12 w-full items-center border-2 border-[var(--color-input-border)] bg-[var(--color-input-bg)] pl-3 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--color-focus-ring)] lg:mb-3 lg:w-80 lg:shrink-0'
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
              className='flex size-11 shrink-0 items-center justify-center hover:bg-[var(--color-surface-chip)]'
              aria-label={t('검색어 지우기', 'Clear search')}
            >
              <X aria-hidden='true' className='size-5' strokeWidth={2.4} />
            </button>
          )}
        </form>
      </div>
    </header>
  );
};

export default React.memo(FeedHeader);
