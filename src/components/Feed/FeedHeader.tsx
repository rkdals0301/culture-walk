'use client';

import { HeadlineSelect } from '@/components/Common/filters/HeadlineSelect';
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

const PERIOD_OPTIONS = CULTURE_PERIOD_OPTIONS.map(({ key, label }) => ({
  value: key,
  label: key === 'all' ? '앞으로' : label,
}));
const CATEGORY_OPTIONS = CULTURE_CATEGORY_OPTIONS.map(({ key, label }) => ({
  value: key,
  label: key === 'all' ? '모든 행사' : label,
}));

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

  return (
    <header className='mx-auto max-w-[90rem] px-4 pb-4 pt-[4.75rem] sm:px-6 sm:pb-6 sm:pt-24 lg:px-8 lg:pt-28'>
      <h1 className='sr-only'>전국 문화행사 둘러보기</h1>
      <div className='flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12'>
        <div
          role='group'
          aria-label='행사 조건'
          className='text-balance text-[clamp(2.1rem,9.4vw,2.75rem)] font-extrabold leading-[1.32] tracking-[-0.045em] sm:text-5xl sm:leading-[1.3] lg:text-[3.75rem] lg:leading-[1.28]'
        >
          <span className='block sm:mr-[0.25em] sm:inline'>
            <HeadlineSelect
              label='날짜 필터'
              value={period}
              options={PERIOD_OPTIONS}
              onChange={value => {
                if (isCulturePeriodKey(value)) onSelectPeriod(value);
              }}
            />
          </span>
          <span className='block sm:inline'>
            <HeadlineSelect
              label='지역 필터'
              value={selectedRegion}
              options={[{ value: 'all', label: '전국' }, ...regions.map(region => ({ value: region, label: region }))]}
              onChange={onSelectRegion}
            />
            <span aria-hidden='true'>에서 열리는 </span>
          </span>
          <span className='block sm:inline'>
            <HeadlineSelect
              label='카테고리 필터'
              value={selectedCategory}
              options={CATEGORY_OPTIONS}
              onChange={value => {
                const option = CULTURE_CATEGORY_OPTIONS.find(({ key }) => key === value);
                if (option) onSelectCategory(option.key);
              }}
            />{' '}
            <span aria-live='polite' aria-atomic='true' className='tabular-nums'>
              {isCountReady && `${totalCount.toLocaleString('ko-KR')}개`}
            </span>
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          role='search'
          className='flex h-12 w-full items-center border-2 border-[var(--color-input-border)] bg-[var(--color-input-bg)] pl-3 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[var(--color-focus-ring)] lg:mb-3 lg:w-80 lg:shrink-0'
        >
          <label htmlFor='feed-search-input' className='sr-only'>
            문화행사 검색
          </label>
          <Search aria-hidden='true' className='size-5 shrink-0' strokeWidth={2.4} />
          <input
            id='feed-search-input'
            type='text'
            value={inputValue}
            onChange={handleInputChange}
            placeholder='행사, 장소, 지역 검색'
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
              aria-label='검색어 지우기'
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
