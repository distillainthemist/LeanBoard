// The Power BI sign-in panel over a wall of three reports. The reports are
// stand-ins this page makes; the hold, the panel and the frames are the
// app's own. window.loads counts each frame's loads.
import "../src/style.css";
import { acquireFrame, placeFrame } from "../src/embedFrames";
import { createHold, signInPanel } from "../src/powerBiSignIn";

const loads: Record<string, number> = {};
Object.assign(window, { loads });
window.addEventListener("message", (e) => {
  if (typeof e.data === "string" && e.data.startsWith("load ")) loads[e.data.slice(5)] = (loads[e.data.slice(5)] ?? 0) + 1;
});
const page = (k: string) =>
  `data:text/html,${encodeURIComponent(`<body style="font:20px sans-serif;display:grid;place-items:center;height:100vh;margin:0;background:%23f7f4ee"><div>Report ${k}<br><button onclick="this.textContent='Signed in';">Sign in</button></div><script>parent.postMessage('load ${k}','*')</script>`.replace(/%23/g, "#"))}`;
const wall = document.getElementById("wall")!;
const hold = createHold({
  settled: () => false,
  settle: (v) => (document.getElementById("log")!.textContent += `answered ${v}\n`),
  ask: signInPanel,
  loadFrame: acquireFrame,
  isPowerBi: () => true,
});
for (const k of ["a", "b", "c"]) {
  const slot = document.createElement("div");
  slot.style.cssText = "height:260px;border:1px solid #ccc";
  wall.appendChild(slot);
  const load = () => {
    if (hold.hold(k, page(k), load)) return;
    acquireFrame(k, page(k));
    placeFrame(k, slot, true);
  };
  load();
}
