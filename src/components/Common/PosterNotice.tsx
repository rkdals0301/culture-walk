import type { ReactNode } from 'react';

interface PosterNoticeProps {
  /** Short lettering that sets the scene, with `\n` between lines. The title carries the actual message. */
  lettering: string;
  title: string;
  /** Use h1 when the notice is the whole page. */
  heading?: 'h1' | 'h2';
  children: ReactNode;
}

export const POSTER_NOTICE_ACTION =
  'inline-flex min-h-12 items-center justify-center gap-2 bg-[var(--color-brand-on-primary)] px-5 text-base font-bold text-[var(--color-brand-primary)] underline-offset-4 hover:underline';

/** Empty and error states, pasted up as one black poster. */
export const PosterNotice = ({ lettering, title, heading: Heading = 'h2', children }: PosterNoticeProps) => (
  <div className='max-w-3xl bg-[var(--color-brand-primary)] p-5 text-[var(--color-brand-on-primary)] sm:p-8'>
    <p aria-hidden='true' className='font-poster text-[clamp(3rem,min(18vw,12svh),8rem)] leading-[0.95] tracking-[-0.03em]'>
      {lettering.split('\n').map(line => (
        <span key={line} className='block'>
          {line}
        </span>
      ))}
    </p>
    <Heading className='mt-4 text-xl sm:mt-6 font-extrabold leading-snug sm:text-2xl'>{title}</Heading>
    <div className='mt-2 max-w-[42ch] text-base leading-relaxed'>{children}</div>
  </div>
);

export const PosterNoticeActions = ({ children }: { children: ReactNode }) => (
  <div className='mt-4 flex sm:mt-6 flex-wrap gap-2'>{children}</div>
);
