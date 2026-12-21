// The animation director's runner: plays each batch of server events through the script
// (script.ts) with real time, sound and toasts, then snaps the stage to the batch's
// authoritative view (sync.ts). If batches pile up (hidden tab, slow device) it fast-forwards.
//
// Only the director writes the stage. The scene and HUD only read it.
import type { RoomEvent, RoomView } from "@poker/protocol";
import { play, setHeat } from "../audio/sfx";
import { potWeight } from "../audio/mixer";
import { onBatch, useApp } from "../state/store";
import { useStage } from "../state/stage";
import { script, type Step } from "./script";
import { stageFromView } from "./sync";

type Batch = { view: RoomView; events: RoomEvent[] };

const queue: Batch[] = [];
let running = false;
let fast = false;
/** Catching up after a hidden tab or a long backlog: drop quiet toasts so they don't arrive in a burst. */
let catchingUp = false;
let idSeq = 0;
const nextId = () => ++idSeq;

export function startDirector() {
  return onBatch((b) => {
    queue.push(b);
    if (!running) void run();
  });
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function exec(step: Step) {
  switch (step.kind) {
    case "set":
      useStage.setState(step.fn(useStage.getState()));
      return;
    case "sfx":
      if (!fast) play(step.name, step.size);
      return;
    case "wait":
      if (!fast) await sleep(step.ms);
      return;
    case "toast":
      if (!(catchingUp && step.quiet)) useApp.getState().toast(step.text);
      return;
  }
}

async function run() {
  running = true;
  while (queue.length) {
    const b = queue.shift()!;
    fast = queue.length > 1 || document.hidden;
    // Being one or two batches behind is normal in a busy hand: "X joined" must still show (plan 2.6).
    catchingUp = queue.length > 4 || document.hidden;
    try {
      for (const ev of b.events) {
        for (const step of script(ev, b.view, { get: useStage.getState, now: performance.now(), nextId })) await exec(step);
      }
    } catch (e) {
      console.error("director", e);
    }
    syncFromView(b.view);
    // Music and rain follow the pot (bets on the table count too).
    const st = useStage.getState();
    setHeat(b.view.hand && !b.view.hand.complete ? potWeight(st.pot + st.seats.reduce((a, x) => a + x.bet, 0), b.view.settings.bigBlind) : 0);
  }
  running = false;
}

/** Make the stage match the server exactly (keeps cosmetic fields like moods and labels). */
export function syncFromView(v: RoomView) {
  useStage.setState(stageFromView(useStage.getState(), v));
}
