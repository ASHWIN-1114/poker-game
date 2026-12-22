import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "./styles.css";
import { startDirector } from "./director/director";
import { stageSlice } from "./director/slice";
import { Hud } from "./hud/Hud";
import { Creator } from "./lobby/Creator";
import { Home } from "./lobby/Home";
import { goHome } from "./shared/nav";
import { TableScene } from "./scene/Scene";
import { useApp } from "./state/store";
import { useUi } from "./state/ui";

startDirector();

const roomFromUrl = () => {
  const c = new URLSearchParams(location.search).get("room")?.toUpperCase() ?? null;
  return c && /^[A-Z2-9]{4,8}$/.test(c) ? c : null;
};

function App() {
  const [room, setRoom] = useState(roomFromUrl);
  const profile = useApp((s) => s.profile);
  const code = useApp((s) => s.code);
  const status = useApp((s) => s.status);
  const joinError = useApp((s) => s.joinError);
  const creatorOpen = useUi((s) => s.creatorOpen);

  useEffect(() => {
    const on = () => setRoom(roomFromUrl());
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);

  useEffect(() => {
    if (room && profile && code !== room) useApp.getState().enterRoom(room);
    if (!room && code) useApp.getState().leaveRoom();
  }, [room, profile, code]);

  if (!profile || creatorOpen || joinError) {
    return (
      <Creator
        initial={profile}
        error={joinError}
        submitLabel={room ? "Take me to the table" : "Save character"}
        onSubmit={(p) => {
          useApp.getState().setProfile(p);
          useUi.getState().set({ creatorOpen: false });
        }}
        onCancel={profile && !joinError ? () => useUi.getState().set({ creatorOpen: false }) : undefined}
      />
    );
  }
  if (!room) return <Home />;
  if (status === "kicked")
    return (
      <div className="home">
        <div className="home-card panel">
          <h1>Removed</h1>
          <p className="tagline">The host removed you from this table.</p>
          <button className="btn primary" onClick={goHome}>
            Back home
          </button>
        </div>
      </div>
    );
  return (
    <>
      <TableScene />
      <Hud />
    </>
  );
}

// The vertical slice (plan 1.6): a fixed table moment for judging the look, no room or server.
const SliceScene = lazy(() => import("./scene/slice/Slice"));
const slice = new URLSearchParams(location.search).has("slice");
if (slice) stageSlice();

createRoot(document.getElementById("root")!).render(
  slice ? (
    <Suspense fallback={null}>
      <SliceScene />
    </Suspense>
  ) : (
    <App />
  ),
);
