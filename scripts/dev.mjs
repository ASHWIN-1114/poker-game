// Starts the room server (wrangler) and the client (vite) together, cross-platform.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync(new URL("../apps/client/dist", import.meta.url), { recursive: true });
const run = (name, args) => {
  const p = spawn("npm", ["run", "dev", "-w", name, "--", ...args], { stdio: "inherit", shell: true });
  p.on("exit", (code) => process.exit(code ?? 0));
  return p;
};
run("@poker/server", []);
run("@poker/client", []);
