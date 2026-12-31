import type { ButtonHTMLAttributes } from 'react';

import clsx from 'clsx';

/** A small pill that reads as 36px tall while keeping a 44px touch target. */
const FilterChip = ({ className, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type={type} className={clsx('walk-chip', className)} {...props} />
);

export default FilterChip;
