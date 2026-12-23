// Numbers never snap: they count to the new value (bigger jumps count longer), pop when they grow
// (a big pop when they grow by half or more) and dip when they shrink (J.6).
import { useEffect, useRef } from "react";
import { fmt } from "./format";
import { bigGrowth, countMs } from "./hudMotion";

/** `duration` fixes the count time (snappy controls); without it the time scales with the jump. */
export function CountUp({ value, duration, className }: { value: number; duration?: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const from = shown.current;
    const to = value;
    if (from === to) {
      if (el.current) el.current.textContent = fmt(to);
      return;
    }
    const ms = duration ?? countMs(to - from, 450);
    const start = performance.now();
    let raf = 0;
    if (el.current) {
      const cls = el.current.classList;
      cls.remove("pop", "big", "dip");
      void el.current.offsetWidth; // restart the animation
      if (to > from) cls.add("pop");
      if (bigGrowth(from, to)) cls.add("big");
      if (to < from && duration === undefined) cls.add("dip");
    }
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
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
