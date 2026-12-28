'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';

interface FilterSelectProps {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  size?: 'sm' | 'md';
  className?: string;
  isActive?: boolean;
}

export const FilterSelect = ({
  label,
  value,
  options,
  onChange,
  size = 'md',
  className,
  isActive = false,
}: FilterSelectProps) => (
  <div className={clsx('relative', className ? className : 'shrink-0')}>
    <select
      aria-label={label}
      value={value}
      onChange={event => onChange(event.target.value)}
      className={clsx(
        'appearance-none rounded-xl border font-bold shadow-2xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]',
        isActive
          ? 'border-[var(--color-brand-primary)] bg-[var(--color-brand-subtle)] text-[var(--color-brand-primary)]'
          : 'border-[var(--color-border-primary)] bg-[var(--color-surface-chip)] text-[var(--color-text-primary)] hover:border-[var(--color-border-control)]',
        className?.includes('w-full') ? 'w-full' : '',
        size === 'sm' ? 'min-h-11 h-8 pl-2.5 pr-6 text-[0.72rem]' : 'min-h-11 h-8 sm:h-9 pl-3 pr-7 text-xs'
      )}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    <ChevronDown
      aria-hidden='true'
      className={clsx(
        'pointer-events-none absolute top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]',
        size === 'sm' ? 'right-1.5 size-3.5' : 'right-2 size-3.5'
      )}
      strokeWidth={2}
    />
  </div>
);
