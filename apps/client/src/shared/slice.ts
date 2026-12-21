// The vertical slice (`?slice`, plan 1.6): which seats the mascots take on a 6-seat table.
/** Seat 0 is the camera side (no body there); five mascots fill the rest. */
export const SLICE = { count: 6, seats: [1, 2, 3, 4, 5] as const };
