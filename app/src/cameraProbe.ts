// The camera test (field-interface-plan-2026-11-29.md, stage 0). The
// field interface wants a scan button, and whether a hosted code app
// may use the camera is NOT something to assume: the app runs in a
// frame the Power Apps player controls, and a framed page gets the
// camera only if the frame hands it over. This measures it, on the
// device it is run on, and says two things:
//
//   1. is the camera allowed here, and if not, who refused;
//   2. can this device read a QR code by itself (the browser's
//      BarcodeDetector), or would the app have to bring a reader.
//
// Runnable by ANYONE from Settings → My profile, like the other
// diagnostics: the interesting run is a frontline person's own phone.
// Nothing leaves the device: no picture is stored or sent, and a code
// that is read is shown as TEXT, never opened.

import { el } from "../../shared/ui/dom";
import { copyText } from "../../shared/ui/clipboard";

export interface CameraFacts {
  secure: boolean;
  framed: boolean;
  hasApi: boolean;
  /** What the frame's permissions policy says, where the browser tells. */
  policy: "allowed" | "blocked" | "not told";
  /** The browser's remembered answer for this site, where it tells. */
  permission: string;
  outcome: "ok" | "refused" | "not run";
  errorName: string;
  errorMessage: string;
  cameraLabel: string;
  reader: "qr" | "no qr" | "none";
  decoded: boolean;
  device: string;
}

export function emptyFacts(): CameraFacts {
  return { secure: false, framed: false, hasApi: false, policy: "not told", permission: "not told", outcome: "not run", errorName: "", errorMessage: "", cameraLabel: "", reader: "none", decoded: false, device: "" };
}

/** Who refused, in a sentence — the part a person acts on. Pure. */
export function refusalWords(f: CameraFacts): string {
  if (!f.secure) return "The page is not on a secure connection, so no browser gives it the camera.";
  if (!f.hasApi) return "This browser offers a page no camera at all.";
  if (f.policy === "blocked") return "The frame LeanBoard runs in does not hand the camera to it. Nothing in the app can change that.";
  if (f.errorName === "NotAllowedError" && f.permission === "denied") return "The camera is blocked for this site in the browser's settings. That is this device's own choice and can be changed there.";
  if (f.errorName === "NotAllowedError") return "The camera was refused. Either the prompt was declined, or the frame LeanBoard runs in does not hand the camera over.";
  if (f.errorName === "NotFoundError" || f.errorName === "OverconstrainedError") return "No camera was found on this device.";
  if (f.errorName === "NotReadableError") return "The camera is in use by something else, or the device would not start it.";
  return `The camera could not be started (${f.errorName || "no reason given"}).`;
}

/** The result, as the lines to read and to paste back. Pure. */
export function probeSummary(f: CameraFacts): string[] {
  const out: string[] = [];
  if (f.outcome === "not run") out.push("CAMERA: not tested yet.");
  else if (f.outcome === "ok") out.push(`CAMERA: ALLOWED${f.cameraLabel !== "" ? ` (${f.cameraLabel})` : ""}.`);
  else out.push(`CAMERA: REFUSED. ${refusalWords(f)}`);
  out.push(
    f.reader === "qr"
      ? `READS QR CODES BY ITSELF: YES${f.outcome === "ok" ? (f.decoded ? ", and it read one just now." : ". Point it at any QR code to prove it.") : "."}`
      : f.reader === "no qr"
        ? "READS QR CODES BY ITSELF: NO. It has a reader, but not for QR codes."
        : "READS QR CODES BY ITSELF: NO. LeanBoard's own reader is used on this device."
  );
  out.push(`Detail: secure ${f.secure ? "yes" : "no"} · in a frame ${f.framed ? "yes" : "no"} · frame policy ${f.policy} · remembered answer ${f.permission}${f.errorName !== "" ? ` · ${f.errorName}${f.errorMessage !== "" ? `: ${f.errorMessage.slice(0, 120)}` : ""}` : ""}`);
  out.push(`Device: ${f.device}`);
  return out;
}

interface Detector {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
interface DetectorCtor {
  new (o: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

/** Mount the test into `host`. Returns its teardown (stops the camera). */
export function mountCameraProbe(host: HTMLElement): () => void {
  const facts = emptyFacts();
  const start = el("button", "app-btn", "Test the camera") as HTMLButtonElement;
  start.type = "button";
  const stop = el("button", "app-btn", "Stop") as HTMLButtonElement;
  stop.type = "button";
  stop.style.display = "none";
  const copy = el("button", "app-link", "Copy the result") as HTMLButtonElement;
  copy.type = "button";
  copy.style.display = "none";
  const bar = el("div", "app-settings-row");
  bar.append(start, stop, copy);
  const video = el("video", "app-camprobe-video") as HTMLVideoElement;
  video.muted = true;
  video.autoplay = true;
  video.setAttribute("playsinline", "");
  video.style.display = "none";
  const read = el("div", "app-camprobe-read", "");
  const out = el("pre", "app-docs-probelog");
  out.style.display = "none";
  host.append(bar, video, read, out);

  let stream: MediaStream | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let dead = false;
  const paint = () => {
    out.style.display = "";
    out.textContent = probeSummary(facts).join("\n");
    copy.style.display = "";
  };
  const halt = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    for (const t of stream?.getTracks() ?? []) t.stop();
    stream = null;
    video.srcObject = null;
    video.style.display = "none";
    stop.style.display = "none";
    start.disabled = false;
  };

  const run = async () => {
    start.disabled = true;
    read.textContent = "";
    facts.device = navigator.userAgent.slice(0, 200);
    facts.secure = window.isSecureContext === true;
    try {
      facts.framed = window.self !== window.top;
    } catch {
      facts.framed = true;
    }
    facts.hasApi = typeof navigator.mediaDevices?.getUserMedia === "function";
    // Chromium tells a page what its frame's policy allows; others do not
    const fp = (document as unknown as { featurePolicy?: { allowsFeature?: (n: string) => boolean } }).featurePolicy;
    try {
      facts.policy = typeof fp?.allowsFeature === "function" ? (fp.allowsFeature("camera") ? "allowed" : "blocked") : "not told";
    } catch {
      facts.policy = "not told";
    }
    try {
      const st = await navigator.permissions?.query({ name: "camera" as PermissionName });
      facts.permission = st?.state ?? "not told";
    } catch {
      facts.permission = "not told";
    }
    // can the device read a code by itself?
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    let detector: Detector | null = null;
    if (Ctor === undefined) facts.reader = "none";
    else {
      try {
        const formats = (await Ctor.getSupportedFormats?.()) ?? [];
        facts.reader = formats.includes("qr_code") ? "qr" : "no qr";
        if (facts.reader === "qr") detector = new Ctor({ formats: ["qr_code"] });
      } catch {
        facts.reader = "none";
      }
    }
    if (!facts.secure || !facts.hasApi) {
      facts.outcome = "refused";
      paint();
      start.disabled = false;
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (dead) return halt();
      facts.outcome = "ok";
      facts.errorName = "";
      facts.errorMessage = "";
      facts.cameraLabel = stream.getVideoTracks()[0]?.label ?? "";
      video.srcObject = stream;
      video.style.display = "";
      stop.style.display = "";
      void video.play().catch(() => undefined);
      if (detector !== null) {
        const d = detector;
        read.textContent = "Point the camera at any QR code.";
        timer = setInterval(() => {
          if (video.readyState < 2) return;
          void d.detect(video).then(
            (codes) => {
              const text = codes[0]?.rawValue ?? "";
              if (text === "") return;
              facts.decoded = true;
              // shown as TEXT — a scanned code is never opened from here
              read.textContent = `Read: ${text.slice(0, 200)}`;
              paint();
            },
            () => undefined
          );
        }, 400);
      }
    } catch (e) {
      facts.outcome = "refused";
      facts.errorName = e instanceof Error ? e.name : "Error";
      facts.errorMessage = e instanceof Error ? e.message : String(e);
      start.disabled = false;
    }
    paint();
  };
  start.addEventListener("click", () => void run());
  stop.addEventListener("click", halt);
  copy.addEventListener("click", () => {
    void copyText(probeSummary(facts).join("\n")).then((ok) => {
      copy.textContent = ok ? "Copied" : "Could not copy. Select the text and copy it by hand.";
    });
  });
  return () => {
    dead = true;
    halt();
  };
}
