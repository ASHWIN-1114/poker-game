// Placeholder until the Velvet Room client is built (see docs/plan.md, "Where we stopped").
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "./styles.css";

function Placeholder() {
  return (
    <main className="placeholder">
      <h1>The Velvet Room</h1>
      <p>Rules engine and room server are done. The 3D table and interface are next.</p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Placeholder />);
