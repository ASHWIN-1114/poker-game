// The "ALL IN" stamp (J.3): slams down over a shover's chips the moment they hit the felt (the
// stage's `stamp`, set by the director at touchdown), holds, then fades. CSS does the motion.
import { useEffect, useState } from "react";
import { Label } from "../Label";
import { useStage } from "../../state/stage";
import type { SeatSpot } from "../../layout/layout";

/** How long the stamp stays mounted, ms (matches the `stamp-slam` keyframes). */
const STAMP_MS = 1500;

/** Just inside the shover's chips, toward the centre; on the felt left of your own (big) hero cards when it's you. */
const stampAt = (spot: SeatSpot, mine: boolean) =>
  mine ? spot.cards.clone().addScaledVector(spot.tangent, -0.75).addScaledVector(spot.normal, -0.29).setY(0.06) : spot.bet.clone().addScaledVector(spot.normal, -0.08).setY(0.06);

export function Stamp({ spots, mySeat }: { spots: SeatSpot[]; mySeat: number | null }) {
  const [live, setLive] = useState<{ id: number; seat: number } | null>(null);
  useEffect(() => {
    let timer = 0;
    const off = useStage.subscribe((st, prev) => {
      if (!st.stamp || st.stamp === prev.stamp) return;
      setLive(st.stamp);
      clearTimeout(timer);
      timer = window.setTimeout(() => setLive(null), STAMP_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  const spot = live ? spots[live.seat] : undefined;
  if (!live || !spot) return null;
  return (
    <Label key={live.id} position={stampAt(spot, live.seat === mySeat)} center zIndexRange={[38, 28]}>
      <div className="stamp">All in</div>
    </Label>
  );
}
