// Home: create a private room (random code) or join one by code.
import { useState, type CSSProperties } from "react";
import { useApp } from "../state/store";
import { useUi } from "../state/ui";
import { banter } from "../shared/banter";
import { goToRoom } from "../shared/nav";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export function randomCode(len = 5) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return [...buf].map((n) => ALPHABET[n % ALPHABET.length]).join("");
}

export function Home() {
  const profile = useApp((s) => s.profile);
  const [code, setCode] = useState("");
  const [quip] = useState(() => banter("home"));
  const valid = /^[A-Z2-9]{4,8}$/.test(code);
  return (
    <div className="home">
      <div className="home-stack">
        <div className="card-fan" aria-hidden>
          {["♠", "♥", "♣", "♦"].map((suit, i) => (
            <i key={suit} className={i % 2 ? "red" : ""} style={{ "--i": i - 1.5 } as CSSProperties}>
              <b>A</b>
              {suit}
            </i>
          ))}
        </div>
        <div className="home-card panel">
          <h1>
            <span className="brand-mark big" aria-hidden />
            Tucker Poker
          </h1>
          <p className="tagline">
            <b>{quip}</b>
            <br />A private card room for your crew. Play chips only.
          </p>
          <button className="btn primary big" onClick={() => goToRoom(randomCode())}>
            Create a room
          </button>
          <div className="or">or join one</div>
          <div className="join-row">
            <input
              className="code-input"
              placeholder="ROOM CODE"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && valid && goToRoom(code)}
            />
            <button className="btn" disabled={!valid} onClick={() => goToRoom(code)}>
              Join
            </button>
          </div>
          {profile && (
            <p className="muted small">
              Playing as <b>{profile.name}</b> ·{" "}
              <button className="link" onClick={() => useUi.getState().set({ profileOpen: true })}>
                edit profile
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
