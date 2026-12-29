import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

export function CursorAura() {
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const springX = useSpring(x, { stiffness: 500, damping: 38, mass: 0.45 });
  const springY = useSpring(y, { stiffness: 500, damping: 38, mass: 0.45 });

  useEffect(() => {
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setEnabled(pointerQuery.matches && !motionQuery.matches);
    sync();
    pointerQuery.addEventListener('change', sync);
    motionQuery.addEventListener('change', sync);
    return () => {
      pointerQuery.removeEventListener('change', sync);
      motionQuery.removeEventListener('change', sync);
      document.body.classList.remove('custom-cursor-enabled');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    document.body.classList.add('custom-cursor-enabled');
    const move = (event: PointerEvent) => {
      x.set(event.clientX);
      y.set(event.clientY);
      setActive(Boolean((event.target as HTMLElement | null)?.closest('a, button, input, select, textarea, [role="button"]')));
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      document.body.classList.remove('custom-cursor-enabled');
    };
  }, [enabled, x, y]);

  if (!enabled) return null;

  return (
    <motion.div className={`cursor-aura${active ? ' is-active' : ''}`} style={{ x: springX, y: springY }} aria-hidden="true">
      <span className="cursor-aura-ring" />
      <span className="cursor-aura-dot" />
    </motion.div>
  );
}
