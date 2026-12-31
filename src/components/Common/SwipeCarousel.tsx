'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';

import clsx from 'clsx';

interface SwipeCarouselProps {
  count: number;
  index: number;
  onIndexChange: (index: number) => void;
  renderSlide: (index: number) => React.ReactNode;
  label: string;
  className?: string;
}

/** Full-width slides on native scroll snapping, so pictures follow the finger. */
const SwipeCarousel = ({ count, index, onIndexChange, renderSlide, label, className }: SwipeCarouselProps) => {
  const scroller = useRef<HTMLDivElement>(null);
  /** Where a scripted scroll is heading. Slides passed on the way are not reported. */
  const target = useRef<number | null>(null);
  const hasPositioned = useRef(false);
  // Neighbours load ahead of the swipe, and a slide that has loaded stays.
  const nearby = [index - 1, index, index + 1].filter(slide => slide >= 0 && slide < count);
  const [seen, setSeen] = useState(() => new Set(nearby));
  if (nearby.some(slide => !seen.has(slide))) setSeen(new Set(Array.from(seen).concat(nearby)));

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element?.clientWidth) return;

    const position = Math.round(element.scrollLeft / element.clientWidth);
    if (position !== index) {
      const isAnimated =
        hasPositioned.current &&
        Math.abs(index - position) === 1 &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.current = index;
      element.scrollTo({ left: index * element.clientWidth, behavior: isAnimated ? 'smooth' : 'instant' });
    }
    hasPositioned.current = true;
  }, [index]);

  const handleScroll = () => {
    const element = scroller.current;
    if (!element?.clientWidth) return;

    const position = Math.round(element.scrollLeft / element.clientWidth);
    if (target.current !== null) {
      if (position === target.current) target.current = null;
      return;
    }
    if (position !== index && position >= 0 && position < count) onIndexChange(position);
  };

  const takeOver = () => {
    target.current = null;
  };

  return (
    <div
      ref={scroller}
      className={clsx('walk-swipe', className)}
      role={count > 1 ? 'group' : undefined}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      aria-label={count > 1 ? label : undefined}
      tabIndex={count > 1 ? 0 : undefined}
      style={{ borderRadius: 'inherit' }}
      onScroll={handleScroll}
      onPointerDown={takeOver}
      onWheel={takeOver}
    >
      {Array.from({ length: count }, (_, slide) => (
        <div key={slide} className='walk-slide' inert={slide !== index}>
          {seen.has(slide) ? renderSlide(slide) : null}
        </div>
      ))}
    </div>
  );
};

export default SwipeCarousel;
