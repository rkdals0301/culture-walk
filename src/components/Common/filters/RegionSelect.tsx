'use client';

import { FilterSelect } from './FilterSelect';

interface RegionSelectProps {
  region: string;
  regionOptions: string[];
  onChange: (region: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export const RegionSelect = ({ region, regionOptions, onChange, size, className }: RegionSelectProps) => (
  <FilterSelect
    label='지역 필터'
    value={region}
    options={[{ value: 'all', label: '전국 전체' }, ...regionOptions.map(option => ({ value: option, label: option }))]}
    onChange={onChange}
    size={size}
    className={className}
  />
);
