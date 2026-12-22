import { useCallback, useEffect, useRef } from 'react';

// The footer credit is intentionally unchanged in appearance. This is only
// a navigation shortcut; the server still requires administrator authentication.
export default function FooterCredit({ enabled = true }: { enabled?: boolean }) {
  const sequence = useRef<{ count: number; startedAt: number; path: string } | null>(null);
  const credit = useRef<HTMLButtonElement>(null);
  const reset = useCallback(() => { sequence.current = null; }, []);

  useEffect(() => {
    reset();
    if (!enabled) return;
    const resetOutside = (event: Event) => {
      if (!credit.current?.contains(event.target as Node)) reset();
    };
    const resetOnMoveOutside = (event: PointerEvent) => {
      if (!sequence.current || !credit.current) return;
      const bounds = credit.current.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) reset();
    };
    document.addEventListener('pointermove', resetOnMoveOutside, true);
    document.addEventListener('pointerdown', resetOutside, true);
    document.addEventListener('click', resetOutside, true);
    document.addEventListener('pointercancel', reset, true);
    window.addEventListener('scroll', reset, { capture: true, passive: true });
    window.addEventListener('wheel', reset, { capture: true, passive: true });
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      document.removeEventListener('pointermove', resetOnMoveOutside, true);
      document.removeEventListener('pointerdown', resetOutside, true);
      document.removeEventListener('click', resetOutside, true);
      document.removeEventListener('pointercancel', reset, true);
      window.removeEventListener('scroll', reset, true);
      window.removeEventListener('wheel', reset, true);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      reset();
    };
  }, [enabled, reset]);

  function onClick() {
    const now = performance.now();
    const path = window.location.pathname;
    const previous = sequence.current;
    const continuing = previous !== null && previous.path === path && now - previous.startedAt <= 5000;
    const count = continuing ? previous.count + 1 : 1;
    sequence.current = { count, startedAt: continuing ? previous.startedAt : now, path };
    if (count === 5) {
      reset();
      window.location.assign('/centro-vocazionale/admin');
    }
  }

  return <p>{enabled
    ? <button
        ref={credit}
        className="site-footer-credit"
        type="button"
        onClick={onClick}
        onPointerLeave={event => {
          // Touch generates pointerleave after every ordinary tap. Do not
          // mistake that normal event for a break in the sequence.
          if (event.pointerType === 'mouse') reset();
        }}
        onKeyDown={event => {
          if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        }}
      >Powered by iFabry Studio</button>
    : 'Powered by iFabry Studio'}</p>;
}
