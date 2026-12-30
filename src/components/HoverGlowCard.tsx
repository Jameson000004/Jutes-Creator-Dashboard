import React, { useEffect, useRef, useState } from 'react';

interface HoverGlowCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  maxTilt?: number;
}

function isMotionReduced(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.motion === 'reduced') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HoverGlowCard({
  children,
  className = '',
  maxTilt = 4.2,
  style,
  ...rest
}: HoverGlowCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const pendingCoordsRef = useRef<{ x: number; y: number; nx: number; ny: number } | null>(null);
  const [glowing, setGlowing] = useState(false);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    if (isMotionReduced()) return;

    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    pendingCoordsRef.current = {
      x,
      y,
      nx: x / rect.width - 0.5,
      ny: y / rect.height - 0.5,
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const coords = pendingCoordsRef.current;
        const target = cardRef.current;
        if (!coords || !target) return;
        target.style.setProperty('--mx', `${coords.x.toFixed(1)}px`);
        target.style.setProperty('--my', `${coords.y.toFixed(1)}px`);
        target.style.setProperty('--tilt-x', `${(-coords.ny * maxTilt).toFixed(2)}deg`);
        target.style.setProperty('--tilt-y', `${(coords.nx * maxTilt).toFixed(2)}deg`);
      });
    }

    if (!glowing) setGlowing(true);
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingCoordsRef.current = null;
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
    }
    setGlowing(false);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`hover-glow-card ${glowing ? 'is-glowing' : ''} ${className}`}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}
