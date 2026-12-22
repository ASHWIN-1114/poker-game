import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/fredoka";
import "./styles.css";
import { startDirector } from "./director/director";
import { Hud } from "./hud/Hud";
import { Profile } from "./lobby/Profile";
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
  const profileOpen = useUi((s) => s.profileOpen);

  useEffect(() => {
    const on = () => setRoom(roomFromUrl());
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);

  useEffect(() => {
    if (room && profile && code !== room) useApp.getState().enterRoom(room);
    if (!room && code) useApp.getState().leaveRoom();
  }, [room, profile, code]);

  // One scene for the whole app: in the lobby it idles behind the card, then becomes the table.
  let lobby: ReactNode = null;
  if (!profile || profileOpen || joinError)
    lobby = (
      <Profile
        initial={profile}
        error={joinError}
        submitLabel={room ? "Take me to the table" : "Save"}
        onSubmit={(p) => {
          useApp.getState().setProfile(p);
          useUi.getState().set({ profileOpen: false });
        }}
        onCancel={profile && !joinError ? () => useUi.getState().set({ profileOpen: false }) : undefined}
      />
    );
  else if (!room) lobby = <Home />;
  else if (status === "kicked")
    lobby = (
      <div className="home">
        <div className="home-card panel">
          <h1>Removed</h1>
          <p className="tagline">The host removed you from this table.</p>
          <button className="btn primary big" onClick={goHome}>
            Back home
          </button>
        </div>
      </div>
    );
  return (
    <>
      <TableScene idle={!!lobby} />
      {lobby ?? <Hud />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
