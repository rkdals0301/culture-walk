import type { RefObject, TouchEvent } from 'react';
import { useRef } from 'react';

const DISMISS_DISTANCE = 80;

/** A drag that starts in content scrolled away from its top belongs to that content. */
const isInScrolledContent = (target: EventTarget, panel: HTMLElement | null) => {
  for (let node = target as HTMLElement | null; node && node !== panel; node = node.parentElement) {
    if (node.scrollTop > 0) return true;
  }
  return false;
};

/**
 * Drags a panel with the finger and dismisses it past a threshold. `y` closes downwards, `x` to the
 * right. Spread the result on the element that accepts the gesture.
 */
export const useSwipeDismiss = (
  axis: 'x' | 'y',
  onDismiss: () => void,
  panelRef: RefObject<HTMLElement | null>
) => {
  const start = useRef<{ x: number; y: number } | null>(null);

  const reset = () => {
    start.current = null;
    if (!panelRef.current) return;
    panelRef.current.style.transform = '';
    panelRef.current.style.transition = '';
  };

  const measure = (touch: { clientX: number; clientY: number }) => {
    if (!start.current) return null;
    const deltaX = touch.clientX - start.current.x;
    const deltaY = touch.clientY - start.current.y;
    const along = axis === 'x' ? deltaX : deltaY;
    const across = axis === 'x' ? deltaY : deltaX;
    return { along, isDismissing: along > 0 && along > Math.abs(across) };
  };

  return {
    onTouchStart: (event: TouchEvent) => {
      // A second finger or a zoomed page means the person is looking around, not closing.
      if (event.touches.length !== 1 || (window.visualViewport?.scale ?? 1) > 1.01) return reset();
      if (axis === 'y' && isInScrolledContent(event.target, panelRef.current)) return reset();
      start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    },
    onTouchMove: (event: TouchEvent) => {
      if (event.touches.length !== 1) return reset();
      const move = measure(event.touches[0]);
      if (!move || !panelRef.current) return;
      panelRef.current.style.transition = 'none';
      panelRef.current.style.transform = move.isDismissing
        ? `translate${axis.toUpperCase()}(${move.along}px)`
        : '';
    },
    onTouchEnd: (event: TouchEvent) => {
      const move = measure(event.changedTouches[0]);
      reset();
      if (move?.isDismissing && move.along > DISMISS_DISTANCE) onDismiss();
    },
    onTouchCancel: reset,
  };
};
