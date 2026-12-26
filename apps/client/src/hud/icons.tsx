// The HUD's own line icons (F48): same weight and rounding as the display font, coloured by `currentColor`.
const S = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const SpeakerIcon = ({ off }: { off: boolean }) => (
  <svg className="hud-icon" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" {...S} fill="currentColor" />
    {off ? <path d="M16 9.5l5 5m0-5l-5 5" {...S} /> : <path d="M15.5 9q2.2 3 0 6M18.5 6.5q4 5.5 0 11" {...S} />}
  </svg>
);

export const SlidersIcon = () => (
  <svg className="hud-icon" viewBox="0 0 24 24" aria-hidden>
    <path d="M4 7h16M4 12h16M4 17h16" {...S} />
    <circle cx={9} cy={7} r={2.6} fill="currentColor" />
    <circle cx={16} cy={12} r={2.6} fill="currentColor" />
    <circle cx={7} cy={17} r={2.6} fill="currentColor" />
  </svg>
);
