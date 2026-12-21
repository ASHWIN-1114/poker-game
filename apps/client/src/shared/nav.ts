// Moving between Home and a room: the room code lives in the URL (?room=CODE).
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
