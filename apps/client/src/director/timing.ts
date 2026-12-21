// Every pause the director makes, in milliseconds, in one place. Tune feel here, not in the script.
// The scene's own tweens (scene/motion.ts) should fit inside these pauses.
export const T = {
  handStart: 500,
  post: 150,
  dealCard: 75,
  dealEnd: 250,
  fold: 320,
  check: 340,
  bet: 420,
  allIn: 900,
  returnChips: 260,
  /** Bets slide into the pot at the end of a street. */
  gather: 450,
  /** Same, before showdown or an award. */
  gatherFinal: 400,
  turnPause: 350,
  riverPause: 800,
  flopCard: 170,
  boardCard: 300,
  streetEnd: 250,
  reveal: 600,
  award: 1500,
} as const;
