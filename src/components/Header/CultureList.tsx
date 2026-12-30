'use client';

import CultureItem from '@/components/Header/CultureItem';
import { useI18n } from '@/i18n/useI18n';
import { FormattedCultureListItem } from '@/types/culture';
import { GeoPoint } from '@/utils/geo';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { useVirtualizer } from '@tanstack/react-virtual';
import clsx from 'clsx';
import { ArrowUp } from 'lucide-react';

interface CultureListProps {
  cultures: FormattedCultureListItem[];
  onItemClick: (culture: FormattedCultureListItem) => void;
  selectedCultureId?: number | null;
  currentLocation?: GeoPoint | null;
  focusCultureId?: number | null;
  initialScrollTop?: number;
  onFocusCultureHandled?: () => void;
  onScrollPositionChange?: (scrollTop: number) => void;
  onEndReached?: () => void;
}

const CultureList = ({
  cultures,
  onItemClick,
  selectedCultureId = null,
  currentLocation = null,
  focusCultureId = null,
  initialScrollTop = 0,
  onFocusCultureHandled,
  onScrollPositionChange,
  onEndReached,
}: CultureListProps) => {
  const { t } = useI18n();
  const parentRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const itemCount = cultures.length;
  const selectedIndex = useMemo(() => {
    if (selectedCultureId == null) {
      return -1;
    }
    return cultures.findIndex(culture => culture.id === selectedCultureId);
  }, [cultures, selectedCultureId]);
  const focusIndex = useMemo(() => {
    if (focusCultureId == null) return -1;
    return cultures.findIndex(culture => culture.id === focusCultureId);
  }, [cultures, focusCultureId]);

  const rowVirtualizer = useVirtualizer({
    count: itemCount,
    overscan: 8,
    getScrollElement: () => parentRef.current,
    getItemKey: index => cultures[index]?.id ?? index,
    // Card content can be 1~2 lines, so measure real row height to avoid overlap.
    measureElement: element => element?.getBoundingClientRect().height ?? 0,
    estimateSize: () => 130,
  });

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    if (scrollHeight - scrollTop - clientHeight < 400) onEndReached?.();
    onScrollPositionChange?.(scrollTop);
    setShowScrollTop(scrollTop > 300);
  };

  const handleScrollToTop = () => {
    parentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (selectedIndex < 0) {
      return;
    }

    rowVirtualizer.scrollToIndex(selectedIndex, { align: 'center' });
  }, [rowVirtualizer, selectedIndex]);

  useEffect(() => {
    if (focusIndex < 0) return;
    rowVirtualizer.scrollToIndex(focusIndex, { align: 'center' });
  }, [focusIndex, rowVirtualizer]);

  useEffect(() => {
    if (initialScrollTop <= 0) {
      return;
    }

    const restoreFrame = window.requestAnimationFrame(() => {
      if (parentRef.current) {
        parentRef.current.scrollTop = initialScrollTop;
      }
    });

    return () => window.cancelAnimationFrame(restoreFrame);
  }, [initialScrollTop]);

  return (
    <div className='relative h-full'>
      <div ref={parentRef} className='h-full overflow-y-auto' onScroll={handleScroll}>
        <div
          className='relative'
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
          }}
        >
          {rowVirtualizer.getVirtualItems().map(virtualItem => {
            const culture = cultures[virtualItem.index];
            const isSelected = selectedCultureId != null && culture.id === selectedCultureId;
            return (
              <button
                type='button'
                key={virtualItem.key}
                ref={element => {
                  rowVirtualizer.measureElement(element);
                  if (!element || culture.id !== focusCultureId) return;
                  element.focus({ preventScroll: true });
                  if (document.activeElement === element) onFocusCultureHandled?.();
                }}
                data-index={virtualItem.index}
                data-culture-id={culture.id}
                className={clsx(
                  'group absolute left-0 right-0 px-2 py-1 text-left focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-focus-ring)]'
                )}
                style={{
                  transform: `translateY(${virtualItem.start}px)`,
                }}
                onClick={() => onItemClick(culture)}
                aria-current={isSelected ? 'true' : undefined}
                aria-pressed={isSelected}
                aria-label={`${culture.title}, ${culture.displayDate}, ${culture.displayPlace}${isSelected ? t(', 선택됨', ', selected') : ''}`}
              >
                <div
                  className={clsx(
                    'relative p-2.5 transition-colors duration-150',
                    isSelected
                      ? 'ring-[var(--color-brand-primary)]/40 bg-[var(--color-brand-subtle)] ring-1'
                      : 'hover:bg-[var(--color-surface-chip)]/70 active:bg-[var(--color-surface-chip)]'
                  )}
                >
                  {isSelected && <span className='sr-only'>{t('선택됨', 'Selected')}</span>}
                  <CultureItem culture={culture} isSelected={isSelected} currentLocation={currentLocation} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
      <button
        type='button'
        onClick={handleScrollToTop}
        tabIndex={showScrollTop ? 0 : -1}
        aria-label={t('목록 맨 위로 스크롤', 'Back to top of list')}
        title={t('목록 맨 위로 스크롤', 'Back to top of list')}
        className={clsx(
          'pointer-events-auto absolute bottom-3 right-3 z-10 flex size-9 items-center justify-center border border-[var(--color-border-primary)] bg-[var(--color-surface-primary)] text-[var(--color-text-primary)] transition-all duration-200 hover:bg-[var(--color-surface-secondary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] active:scale-95',
          showScrollTop
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-2 opacity-0'
        )}
      >
        <ArrowUp className='size-4 text-[var(--color-text-primary)]' strokeWidth={2.2} />
      </button>
    </div>
  );
};

export default CultureList;
