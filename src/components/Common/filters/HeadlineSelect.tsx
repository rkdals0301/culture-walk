'use client';

import { ChevronDown } from 'lucide-react';

interface HeadlineSelectProps {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

/**
 * A filter set as a word in the headline. The native select lies over the word,
 * so phones open their own picker while the text keeps its natural width.
 */
export const HeadlineSelect = ({ label, value, options, onChange }: HeadlineSelectProps) => (
  <span className='relative inline-flex min-h-11 max-w-full items-center border-b-[3px] border-current leading-[1.15] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-4 focus-within:outline-[var(--color-focus-ring)] hover:bg-[var(--color-surface-chip)] sm:border-b-4'>
    <span aria-hidden='true' className='truncate'>
      {options.find(option => option.value === value)?.label ?? value}
    </span>
    <ChevronDown aria-hidden='true' className='ml-[0.06em] size-[0.62em] shrink-0' strokeWidth={3.4} />
    <select
      aria-label={label}
      value={value}
      onChange={event => onChange(event.target.value)}
      className='absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0'
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </span>
);
