// Home: create a private room (random code) or join one by code.
import { useState } from "react";
import { useApp } from "../state/store";
import { useUi } from "../state/ui";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
export function randomCode(len = 5) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return [...buf].map((n) => ALPHABET[n % ALPHABET.length]).join("");
}

export function goToRoom(code: string) {
  const url = new URL(location.href);
  url.searchParams.set("room", code);
  history.pushState(null, "", url);
  dispatchEvent(new PopStateEvent("popstate"));
}

export function goHome() {
  const url = new URL(location.href);
  url.searchParams.delete("room");
  history.pushState(null, "", url);
  dispatchEvent(new PopStateEvent("popstate"));
}

export function Home() {
  const profile = useApp((s) => s.profile);
  const [code, setCode] = useState("");
  const valid = /^[A-Z2-9]{4,8}$/.test(code);
  return (
    <div className="home">
      <div className="home-card panel">
        <h1>The Velvet Room</h1>
        <p className="tagline">A private card room for your crew. Texas Hold'em, play chips only.</p>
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
            <button className="link" onClick={() => useUi.getState().set({ creatorOpen: true })}>
              change character
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
