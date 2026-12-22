// Profile card: a name and an accent colour (tints your nameplate). No characters (decision 52).
// The protocol still carries an avatar, and the server refuses two identical ones, so each profile
// keeps a hidden random avatar and only its accent colour is shown and chosen here.
import { useState } from "react";
import { randomAvatar, type Avatar } from "@poker/protocol";

export const ACCENTS = ["#F2B54B", "#E5584F", "#4FB3E5", "#7FD3A8", "#B07CF0", "#F07CB8", "#F28C3B", "#E9E2D6"];

export function Profile({
  initial,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { name: string; avatar: Avatar } | null;
  error?: string | null;
  submitLabel: string;
  onSubmit: (p: { name: string; avatar: Avatar }) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [avatar, setAvatar] = useState<Avatar>(() => initial?.avatar ?? { ...randomAvatar(), accentColor: ACCENTS[Math.floor(Math.random() * ACCENTS.length)] });
  const valid = name.trim().length > 0;
  // After a join error (e.g. "look taken"), re-roll the hidden parts so a retry can't clash again.
  const submit = () => valid && onSubmit({ name: name.trim(), avatar: error ? { ...randomAvatar(), accentColor: avatar.accentColor } : avatar });
  return (
    <div className="home">
      <div className="home-card panel">
        <h1>Take a seat</h1>
        <label className="name-field">
          <span>Your name</span>
          <input autoFocus maxLength={18} value={name} placeholder="e.g. Lucky Sam" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        </label>
        <div className="opt">
          <div className="opt-title">Your colour</div>
          <div className="swatches">
            {ACCENTS.map((c) => (
              <button
                key={c}
                aria-label={c}
                className={`swatch${c.toLowerCase() === avatar.accentColor.toLowerCase() ? " on" : ""}`}
                style={{ background: c }}
                onClick={() => setAvatar((a) => ({ ...a, accentColor: c }))}
              />
            ))}
          </div>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="btn-row">
          {onCancel && (
            <button className="btn ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="btn primary big" disabled={!valid} onClick={submit}>
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
