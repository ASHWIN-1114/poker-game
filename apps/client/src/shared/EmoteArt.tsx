// Drawn art for the things no emoji covers: the dab, the LG TV and the plane seen from the side. Plain
// SVG, coloured only through the CSS variables; motion is in styles.css (`.dab-*`, `.tv-*`).
import { EMOTE_ICON, type Emote } from "./emotes";

/** The six stripes, top to bottom (`--orange` is mixed in styles.css :root from coral and gold). */
export const RAINBOW_VARS = ["--coral", "--orange", "--gold", "--mint-lo", "--chip-blue", "--chip-purple"];

const v = (name: string) => `var(${name})`;
const LINE = { stroke: v("--shade"), strokeWidth: 3.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** A sleeve with an ink outline and a hand on the end. */
function Arm({ d, hand }: { d: string; hand: [number, number] }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx={hand[0]} cy={hand[1]} r={8.5} fill={v("--gold")} stroke={v("--shade")} strokeWidth={3.5} />
      <path d={d} stroke={v("--shade")} strokeWidth={20} />
      <path d={d} stroke="var(--accent, var(--chip-blue))" strokeWidth={13.5} />
    </g>
  );
}

function Head() {
  return (
    <>
      <circle cx={60} cy={46} r={23} fill={v("--gold")} {...LINE} />
      <ellipse cx={52} cy={35} rx={8} ry={5} fill={v("--gold-hi")} transform="rotate(-24 52 35)" />
      {/* deal-with-it shades */}
      <path d="M39 42h42v5q-1 8-9 8t-10-9h-4q-2 9-10 9t-9-8z" fill={v("--shade")} />
      <path d="M44 45l5 0-4 5zM65 45l5 0-4 5z" fill={v("--rim-light")} />
      <path d="M52 60q9 5 17-2" fill="none" {...LINE} strokeWidth={3} />
    </>
  );
}

function Body() {
  return (
    <>
      <path d="M32 118V94q0-22 28-22t28 22v24z" fill="var(--accent, var(--chip-blue))" {...LINE} />
      <path d="M53 74l7 12 7-12" fill="none" stroke={v("--shade")} strokeWidth={3} strokeLinecap="round" />
    </>
  );
}

/** Two poses in one drawing: arms down (`.dab-rest`), then the dab (`.dab-pose`). `still`: just the dab. */
export function DabArt({ still }: { still?: boolean }) {
  return (
    <svg className={`dab-art${still ? " still" : ""}`} viewBox="0 0 128 120" aria-hidden>
      {!still && (
        <g className="dab-rest">
          <Body />
          <Arm d="M36 90L27 112" hand={[25, 114]} />
          <Arm d="M84 90L93 112" hand={[95, 114]} />
          <Head />
        </g>
      )}
      <g className="dab-pose">
        {/* the far arm, thrown out straight */}
        <Arm d="M82 86L110 44" hand={[114, 37]} />
        <Body />
        <g transform="rotate(-20 60 60) translate(-7 6)">
          <Head />
        </g>
        {/* the near arm: elbow up by the ear, forearm across the face */}
        <Arm d="M40 90L18 66L62 34" hand={[69, 29]} />
      </g>
    </svg>
  );
}

/**
 * The LG TV: static, then a rainbow pours in from the side and fills the screen stripe by stripe, then
 * the letters. `still`: the finished picture (tray button).
 */
export function TvArt({ still }: { still?: boolean }) {
  return (
    <svg className={`tv-art${still ? " still" : ""}`} viewBox="0 0 150 112" aria-hidden>
      {!still &&
        RAINBOW_VARS.map((c, i) => (
          <path key={c} className="tv-beam" d={`M${-62 + i * 6} 112C${-52 + i * 5} ${10 + i * 6} 10 ${-4 + i * 7} 40 ${22 + i * 10}`} fill="none" stroke={v(c)} strokeWidth={7} pathLength={1} style={{ animationDelay: `${0.25 + i * 0.05}s` }} />
        ))}
      <g className="tv-set">
        <path d="M52 100h46l7 9H45z" fill={v("--ink-3")} {...LINE} />
        <rect x={69} y={86} width={12} height={15} fill={v("--ink-2")} {...LINE} />
        <rect x={12} y={8} width={126} height={82} rx={8} fill={v("--ink")} {...LINE} strokeWidth={4} />
        <rect x={19} y={15} width={112} height={66} rx={3} fill={v("--ink-3")} />
        {!still && <rect className="tv-static" x={19} y={15} width={112} height={66} rx={3} />}
        {RAINBOW_VARS.map((c, i) => (
          <rect key={c} className="tv-stripe" x={19} y={15 + i * 11} width={112} height={11.4} fill={v(c)} style={{ animationDelay: `${0.38 + i * 0.16}s` }} />
        ))}
        <g className="tv-text" fontFamily="var(--display)" fontWeight={700} textAnchor="middle" fill={v("--white")} stroke={v("--shade")} strokeWidth={6} strokeLinejoin="round" paintOrder="stroke">
          <text x={75} y={59} fontSize={33}>
            LG TV
          </text>
        </g>
        <path d="M24 19h42L38 77H24z" fill={v("--white")} opacity={0.13} />
        <circle cx={126} cy={85.5} r={1.8} fill={v("--coral")} />
      </g>
    </svg>
  );
}

/** A chunky little prop plane from the side, nose to the right; shark grin, spinning propeller. */
export function PlaneArt() {
  return (
    <svg className="plane-art" viewBox="0 0 120 64" aria-hidden>
      <path d="M12 30L4 8h14l14 18z" fill={v("--coral-lo")} {...LINE} />
      <path d="M8 32q2-10 26-11l36-3q32 0 38 15-4 15-36 16-44 0-64-17z" fill={v("--coral")} {...LINE} />
      <path d="M22 41q32 9 62 5 20-2 24-13-4 15-36 16-30 0-50-8z" fill={v("--coral-lo")} />
      <path d="M52 19q3-12 15-12t16 11z" fill={v("--rim-light")} {...LINE} />
      <path d="M58 15q3-5 9-5" fill="none" stroke={v("--white")} strokeWidth={3} strokeLinecap="round" />
      {/* grin and eye */}
      <path d="M84 40q12 1 20-5-4 11-20 11z" fill={v("--white")} {...LINE} strokeWidth={2.5} />
      <path d="M89 40l2 5M95 39l2 5" stroke={v("--shade")} strokeWidth={2} />
      <circle cx={93} cy={28} r={5} fill={v("--white")} {...LINE} strokeWidth={2.5} />
      <circle cx={95} cy={29} r={2.2} fill={v("--shade")} />
      <path d="M87 21l10 3" {...LINE} strokeWidth={3} />
      {/* wing */}
      <path d="M44 36h30L56 58H42z" fill={v("--gold")} {...LINE} />
      <ellipse cx={110} cy={33} rx={5} ry={6} fill={v("--gold-lo")} {...LINE} strokeWidth={3} />
      <ellipse className="plane-prop" cx={115} cy={33} rx={3.5} ry={23} fill={v("--ivory")} opacity={0.75} />
    </svg>
  );
}

/** An emote as a picture: its emoji, or the drawn art. */
export function EmoteArt({ emote, still }: { emote: Emote; still?: boolean }) {
  if (emote === "dab") return <DabArt still={still} />;
  if (emote === "lgtv") return <TvArt still={still} />;
  return <>{EMOTE_ICON[emote]}</>;
}
