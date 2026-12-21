// Numbers never snap: they count to the new value, and pop a little when they grow.
import { useEffect, useRef } from "react";

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function CountUp({ value, duration = 450, className }: { value: number; duration?: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const from = shown.current;
    const to = value;
    if (from === to) {
      if (el.current) el.current.textContent = fmt(to);
      return;
    }
    const start = performance.now();
    let raf = 0;
    if (to > from && el.current) {
      el.current.classList.remove("pop");
      void el.current.offsetWidth;
      el.current.classList.add("pop");
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const k = 1 - Math.pow(1 - t, 3);
      shown.current = from + (to - from) * k;
      if (el.current) el.current.textContent = fmt(shown.current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return (
    <span ref={el} className={className}>
      {fmt(shown.current)}
    </span>
  );
}
