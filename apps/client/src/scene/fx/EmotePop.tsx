// An emote over a seat: every emote has its own little move and its own sound, and the two showstoppers (the
// dab, the LG TV) are drawn and end in particles. Styles: shared/emotes.ts EMOTE_STYLE and `.m-*` in styles.css.
import { useEffect, useRef, type CSSProperties } from "react";
import { emoteSound } from "../../audio/emoteSfx";
import { SAFE } from "../../layout/framing";
import { EmoteArt } from "../../shared/EmoteArt";
import { DAB_LOCK, EMOTE_STYLE, LGTV_BURST, type Emote } from "../../shared/emotes";
import { embers, frost, RAINBOW, sparkles } from "./particles";
import { shakeScreen } from "./screen";

/** Seconds into an emote when its particles go off, and what they are. */
const PARTICLES: Partial<Record<Emote, [number, (x: number, y: number) => void]>> = {
  fire: [0.1, embers],
  dab: [DAB_LOCK, frost],
  lgtv: [
    LGTV_BURST,
    (x, y) => {
      sparkles(x, y, RAINBOW, 130);
      shakeScreen(false);
    },
  ],
};

export function EmotePop({ emote, accent }: { emote: Emote; accent: string }) {
  const box = useRef<HTMLDivElement>(null);
  const st = EMOTE_STYLE[emote];
  useEffect(() => {
    // Far seats sit just under the top bar: slide the emote down so none of it is hidden behind the bar.
    const el = box.current!;
    const r = el.getBoundingClientRect();
    if (r.height && r.top < SAFE.top + 4) el.style.marginTop = `${2 * (SAFE.top + 4 - r.top)}px`;
    emoteSound(emote);
    const p = PARTICLES[emote];
    if (!p) return;
    const t = setTimeout(() => {
      const at = el.getBoundingClientRect();
      p[1](at.left + at.width / 2, at.top + at.height / 2);
    }, p[0] * 1000);
    return () => clearTimeout(t);
  }, [emote]);
  return (
    <div className={`emote-box e-${emote}`} ref={box} style={{ "--accent": accent } as CSSProperties}>
      <div className="emote-rays" />
      <div className="emote-pop">
        <div className={`emote-move m-${st.motion}`}>
          <EmoteArt emote={emote} />
        </div>
      </div>
      {st.bits?.map((b, i) => (
        <span key={i} className={`emote-bit${st.fall ? " fall" : ""}`} style={{ "--i": i, "--x": `${(i % 2 ? 1 : -1) * (14 + i * 7)}px` } as CSSProperties}>
          {b}
        </span>
      ))}
      {emote === "dab" && <div className="impact-callout cold">ICE COLD</div>}
      {emote === "lgtv" && <div className="impact-callout rainbow">LG TV!</div>}
    </div>
  );
}
