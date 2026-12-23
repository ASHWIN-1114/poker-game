// Close a popup (emote tray, chat, menus, drawers) when the player clicks anywhere outside it,
// the table included. `ignore` is a CSS selector for places that must not close it, such as the
// button that toggles it when that button lives outside the popup.
import { useEffect, type RefObject } from "react";

export function useClickAway(ref: RefObject<HTMLElement | null>, open: boolean, onAway: () => void, ignore?: string) {
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || ref.current?.contains(t)) return;
      if (ignore && t.closest?.(ignore)) return;
      onAway();
    };
    // Capture phase, so a click that something else stops (the 3D canvas) still counts.
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [ref, open, onAway, ignore]);
}
