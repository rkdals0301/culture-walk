import { WalkMark } from '@/components/Common/WalkMark';
import type { ReactNode } from 'react';

interface PosterNoticeProps {
  title: string;
  /** Use h1 when the notice is the whole page. */
  heading?: 'h1' | 'h2';
  children: ReactNode;
}

export const POSTER_NOTICE_ACTION =
  'inline-flex min-h-12 items-center justify-center gap-2 walk-action px-5 text-base font-bold underline-offset-4 hover:underline';

export const PosterNotice = ({ title, heading: Heading = 'h2', children }: PosterNoticeProps) => (
  <div className='walk-notice'>
    <WalkMark />
    <Heading className='mt-4 text-xl sm:mt-6 font-extrabold leading-snug sm:text-2xl'>{title}</Heading>
    <div className='mt-2 max-w-[42ch] text-base leading-relaxed'>{children}</div>
  </div>
);

export const PosterNoticeActions = ({ children }: { children: ReactNode }) => (
  <div className='mt-4 flex sm:mt-6 flex-wrap gap-2'>{children}</div>
);
