'use client';

import { useI18n } from '@/i18n/useI18n';

import type React from 'react';

import clsx from 'clsx';
import { Compass, RotateCcw, Ticket } from 'lucide-react';

interface FreeOnlyToggleProps {
  isFreeOnly: boolean;
  onToggle: () => void;
  size?: 'sm' | 'md';
}

export const FreeOnlyToggle = ({ isFreeOnly, onToggle, size = 'md' }: FreeOnlyToggleProps) => {
  const { t } = useI18n();
  return (
    <button
      type='button'
      onClick={onToggle} data-action='free'
      aria-pressed={isFreeOnly}
      className={clsx(
        'walk-pill flex shrink-0 items-center gap-1.5 border font-bold transition-all',
        size === 'sm' ? 'min-h-11 px-2 text-[0.8125rem]' : 'min-h-11 px-3 text-sm',
        isFreeOnly
          ? 'border-[var(--color-selected-border)] bg-[var(--color-selected-bg)] text-[var(--color-selected-text)]'
          : 'border-transparent bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)] hover:text-[var(--color-text-primary)]'
      )}
    >
      <Ticket className='size-3.5' strokeWidth={2} />
      <span>{t('무료만', 'Free only')}</span>
    </button>
  );
};

interface LocationToggleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isActive: boolean;
  isLocating: boolean;
  onToggle: () => void;
  size?: 'sm' | 'md';
  compact?: boolean;
}

export const LocationToggle = ({
  isActive,
  isLocating,
  onToggle,
  size = 'md',
  compact = false,
  'aria-label': ariaLabel,
  'aria-pressed': ariaPressed,
  title,
  ...rest
}: LocationToggleProps) => {
  const { t } = useI18n();
  const defaultLabel = isLocating
    ? t('위치 확인 취소', 'Cancel location request')
    : isActive
      ? t('내 주변 해제', 'Stop using my location')
      : t('내 위치', 'My location');
  const effectiveLabel = ariaLabel ?? defaultLabel;

  return (
    <button
      type='button'
      onClick={onToggle}
      data-action='location'
      aria-pressed={ariaPressed ?? isActive}
      aria-label={effectiveLabel}
      title={title ?? effectiveLabel}
      {...rest}
      className={clsx(
        'walk-pill flex shrink-0 items-center justify-center border font-bold transition-all',
        size === 'sm' ? 'min-h-11 gap-1 px-2.5 text-[0.8125rem]' : 'min-h-11 gap-1.5 px-3 text-sm',
        compact && 'min-w-11 px-2',
        isActive
          ? 'border-[var(--color-selected-border)] bg-[var(--color-selected-bg)] text-[var(--color-selected-text)]'
          : 'border-transparent bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)] hover:text-[var(--color-text-primary)]',
        isLocating &&
          'cursor-pointer border-[var(--color-border-control)]'
      )}
    >
      <Compass
        className={clsx('size-3.5', isLocating && 'animate-spin text-[var(--color-brand-primary)]')}
        strokeWidth={2}
      />
      {!compact && (
        <span>
          {isLocating
            ? t('취소', 'Cancel')
            : isActive
              ? t('내 주변', 'Near me')
              : t('내 위치', 'My location')}
        </span>
      )}
    </button>
  );
};

interface ResetFiltersButtonProps {
  onReset: () => void;
  size?: 'sm' | 'md';
}

export const ResetFiltersButton = ({ onReset, size = 'md' }: ResetFiltersButtonProps) => {
  const { t } = useI18n();
  return (
    <button
      type='button'
      onClick={onReset} data-action='reset' title={t('필터 조건 초기화', 'Reset filters')}
      className={clsx(
        'flex shrink-0 items-center gap-1 font-bold text-[var(--color-brand-primary)] transition-colors hover:bg-[var(--color-surface-chip)]',
        size === 'sm' ? 'min-h-11 px-2 text-[0.8125rem]' : 'min-h-11 px-3 text-sm'
      )}
      aria-label={t('필터 조건 초기화', 'Reset filters')}
    >
      <RotateCcw className='size-3' />
      <span>{t('초기화', 'Reset')}</span>
    </button>
  );
};
