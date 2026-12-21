// A 3D-anchored HTML label: drei <Html>, but mounted only once the canvas has connected its events.
// drei picks its overlay element from `events.connected`, which is still empty on the first frame;
// when it fills in, every label's own React root would be unmounted and remounted in the middle of
// a commit ("synchronously unmount a root", then a `removeChild` crash: plan 2.5). Use this, not Html.
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { ComponentProps } from "react";

export function Label(props: ComponentProps<typeof Html>) {
  const connected = useThree((s) => s.events.connected);
  if (!connected) return null;
  return <Html {...props} />;
}
