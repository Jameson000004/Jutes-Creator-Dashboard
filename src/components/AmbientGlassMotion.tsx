import { useEffect, useRef } from 'react';

export function AmbientGlassMotion() {
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = parallaxRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId: number | null = null;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const isReduced = () =>
      motionQuery.matches || document.documentElement.dataset.motion === 'reduced';

    const tick = () => {
      rafId = null;
      if (isReduced()) {
        currentX = 0;
        currentY = 0;
        el.style.setProperty('--bg-px', '0px');
        el.style.setProperty('--bg-py', '0px');
        return;
      }

      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      el.style.setProperty('--bg-px', `${currentX.toFixed(2)}px`);
      el.style.setProperty('--bg-py', `${currentY.toFixed(2)}px`);

      if (Math.abs(targetX - currentX) > 0.1 || Math.abs(targetY - currentY) > 0.1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || isReduced()) return;
      const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetX = nx * -52;
      targetY = ny * -34;
      scheduleTick();
    };

    const handlePointerLeave = () => {
      targetX = 0;
      targetY = 0;
      scheduleTick();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="jutes-ambient-stage print-hide" aria-hidden="true">
      <div ref={parallaxRef} className="jutes-ambient-parallax">
        <div className="jutes-ambient-orb jutes-orb-cobalt" />
        <div className="jutes-ambient-orb jutes-orb-violet" />
        <div className="jutes-ambient-orb jutes-orb-magenta" />
        <div className="jutes-light-sweep" />
      </div>
    </div>
  );
}
