// Table-level rules that sit between hands: who is dealt in and where the button goes.

export interface SeatStatus {
  seat: number;
  stack: number;
  sittingOut: boolean;
}

/** Seats that will be dealt into the next hand, in seat order. */
export function dealtInSeats(seats: SeatStatus[]): number[] {
  return seats
    .filter((s) => s.stack > 0 && !s.sittingOut)
    .map((s) => s.seat)
    .sort((a, b) => a - b);
}

/**
 * Simplified moving button: the button moves to the next dealt-in seat clockwise from the
 * previous button seat (whether or not that player is still there). `prevButton` = -1 for the
 * first hand, which puts the button on the lowest dealt-in seat.
 */
export function nextButton(prevButton: number, dealtIn: number[]): number {
  if (dealtIn.length === 0) throw new Error("nobody to deal in");
  if (prevButton < 0) return dealtIn[0];
  return dealtIn.find((s) => s > prevButton) ?? dealtIn[0];
}
