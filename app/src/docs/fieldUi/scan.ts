// The field interface's scanner (field-interface-plan-2026-11-29.md,
// stage 7; Ben's three decisions of the walk).
//
//  - The camera is on only while this panel is open. No picture is kept
//    or sent: a frame is drawn to a canvas in memory, read, and
//    overwritten by the next.
//  - The device's own QR reader where the browser has one; otherwise
//    the bundled one (`src/vendor/qr`, MIT), loaded at that moment.
//  - A scanned FIELD INTERFACE or DOCUMENT link for this app is
//    followed. Any other LeanBoard link is shown and opened only on a
//    press. Anything else is shown as text and never opened.
//  - The button is always there: a refusal is explained, and
//    remembered, so the next press explains at once and still offers to
//    try again.

import { copyText } from "../../../../shared/ui/clipboard";
import { clear, el } from "../../../../shared/ui/dom";
import { emptyFacts, refusalWords } from "../../cameraProbe";
import { ScannedLink, appIdentityWords, looksLikePlayerLink, readScannedLink } from "../../links";
import { parseFieldHash } from "./model";

const REFUSED_KEY = "ltk-scan-refused";

interface Detector {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}
interface DetectorCtor {
  new (o: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

const btn = (label: string, cls: string): HTMLButtonElement => {
  const b = el("button", cls, label) as HTMLButtonElement;
  b.type = "button";
  return b;
};
const remembered = (): string => {
  try {
    return localStorage.getItem(REFUSED_KEY) ?? "";
  } catch {
    return "";
  }
};
const remember = (words: string): void => {
  try {
    if (words === "") localStorage.removeItem(REFUSED_KEY);
    else localStorage.setItem(REFUSED_KEY, words);
  } catch {
    /* nowhere to keep it: the next press simply asks again */
  }
};

export interface ScanHandlers {
  /** A field interface or a place in one: the app's route for it. */
  onPlace: (hash: string) => void;
  onDoc: (listId: string, itemId: number) => void;
  /** Another LeanBoard link, once "Open in LeanBoard" is pressed. */
  onOther: (link: Extract<ScannedLink, { kind: "other" }>) => void;
  /** Is this interface one of this app's? Asked only when the device's
   *  player did not say which app it is running (a phone), so the link
   *  could not be matched by its id. */
  knowsInterface?: (id: string) => Promise<boolean>;
  /** Likewise for a document's library. */
  knowsLibrary?: (listId: string) => Promise<boolean>;
  /** The harness: treat this text as scanned, with no camera. */
  pretend?: string;
}

/** Open the scanner over the page. Returns its closer (the page calls
 *  it when it is torn down, so a camera is never left running). */
export function openScanner(o: ScanHandlers): () => void {
  const root = el("div", "app-fi-scan");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Scan a QR code");
  const video = el("video", "app-fi-scanvideo") as HTMLVideoElement;
  video.muted = true;
  video.autoplay = true;
  video.setAttribute("playsinline", ""); // an iPhone would otherwise take the video full screen
  const frame = el("div", "app-fi-scanframe");
  const foot = el("div", "app-fi-scanfoot");
  const status = el("div", "app-fi-scanstatus", "Starting the camera…");
  const cancel = btn("Cancel", "app-btn");
  foot.append(status, cancel);
  const card = el("div", "app-fi-scancard");
  card.style.display = "none";
  root.append(video, frame, foot, card);
  document.body.appendChild(root);

  let stream: MediaStream | null = null;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stopCamera = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
  };
  const close = () => {
    if (closed) return;
    closed = true;
    stopCamera();
    root.remove();
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("hashchange", close);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  };
  // a page put in the background must not keep the camera
  const onHide = () => {
    if (document.hidden) close();
  };
  cancel.addEventListener("click", close);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("hashchange", close);

  /** A message in place of the camera: words, and what can be done. */
  const say = (title: string, lines: (string | HTMLElement)[], actions: HTMLButtonElement[]) => {
    stopCamera();
    video.style.display = frame.style.display = foot.style.display = "none";
    clear(card);
    card.style.display = "";
    card.appendChild(el("div", "app-fi-scantitle", title));
    for (const l of lines) card.appendChild(typeof l === "string" ? el("div", "app-fi-scanline", l) : l);
    const row = el("div", "app-fi-scanacts");
    const done = btn("Close", "app-link");
    done.addEventListener("click", close);
    row.append(done, ...actions);
    card.appendChild(row);
    (actions[actions.length - 1] ?? done).focus();
  };
  const again = (label = "Scan again"): HTMLButtonElement => {
    const b = btn(label, "app-btn app-btn-primary");
    b.addEventListener("click", () => void start(true));
    return b;
  };

  const refused = (words: string) => {
    remember(words);
    say("The camera is not available here", [words, "Your phone's own camera can still read the same code: point it at the code and tap the link it shows."], [again("Try again")]);
  };

  /** The text of a code that is not followed. A Power Apps link that
   *  was not taken for this app's says what this device knows the app
   *  as — the fact needed to tell a wrong code from a wrong rule. */
  const notOurs = (text: string) => {
    const box = el("div", "app-fi-scantext", text.slice(0, 600));
    const copy = btn("Copy", "app-btn");
    copy.addEventListener("click", () => {
      void copyText(text).then((ok) => {
        copy.textContent = ok ? "Copied" : "Could not copy";
      });
    });
    const lines: (string | HTMLElement)[] = ["Nothing was opened. The code reads:", box];
    if (looksLikePlayerLink(text)) lines.push(el("div", "app-fi-scannote", `It is a Power Apps link, but not one for this app here: ${appIdentityWords()}.`));
    say("This is not a LeanBoard code", lines, [copy, again()]);
  };

  /** A link in LeanBoard's shape that the device could not match by the
   *  app's id: followed only if what it names is in this app's data. */
  const proven = async (ask: Promise<boolean> | undefined): Promise<boolean> => {
    if (ask === undefined) return false;
    stopCamera();
    status.textContent = "Checking the code…";
    return ask.catch(() => false);
  };

  const got = (text: string) => {
    if (closed) return;
    const link = readScannedLink(text);
    if (link.kind === "place") {
      void (async () => {
        if (!link.sure && !(await proven(o.knowsInterface?.(parseFieldHash(link.hash)?.id ?? "")))) return closed ? undefined : notOurs(text);
        if (closed) return;
        close();
        o.onPlace(link.hash);
      })();
    } else if (link.kind === "doc") {
      void (async () => {
        if (!link.sure && !(await proven(o.knowsLibrary?.(link.listId)))) return closed ? undefined : notOurs(text);
        if (closed) return;
        close();
        o.onDoc(link.listId, link.itemId);
      })();
    } else if (link.kind === "other") {
      const open = btn("Open in the full app", "app-btn");
      open.addEventListener("click", () => {
        close();
        o.onOther(link);
      });
      say(`This code is for ${link.what}`, ["It is a LeanBoard link, but not a field interface or a document. Opening it leaves this page."], [open, again()]);
    } else notOurs(text);
  };

  /** One reader for the visit: the browser's own, else the bundled one. */
  const makeReader = async (): Promise<(v: HTMLVideoElement) => Promise<string>> => {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (Ctor) {
      try {
        const formats = (await Ctor.getSupportedFormats?.()) ?? [];
        if (formats.includes("qr_code")) {
          const d = new Ctor({ formats: ["qr_code"] });
          return async (v) => (await d.detect(v))[0]?.rawValue ?? "";
        }
      } catch {
        /* a reader that will not start is no reader: use ours */
      }
    }
    const { decodeQR } = await import("../../vendor/qr/decode.js");
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d", { willReadFrequently: true });
    return async (v) => {
      if (g === null || v.videoWidth === 0) return "";
      // a phone's frame is far larger than a code needs: read it at 960
      const scale = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      g.drawImage(v, 0, 0, canvas.width, canvas.height);
      try {
        return decodeQR(g.getImageData(0, 0, canvas.width, canvas.height));
      } catch {
        return ""; // no code in this frame
      }
    };
  };

  const start = async (asked: boolean): Promise<void> => {
    if (closed) return;
    if (o.pretend !== undefined) return got(o.pretend);
    card.style.display = "none";
    video.style.display = frame.style.display = foot.style.display = "";
    status.textContent = "Starting the camera…";
    // refused before: say so at once, and let the person try again
    const before = remembered();
    if (before !== "" && !asked) return refused(before);
    const facts = emptyFacts();
    facts.secure = window.isSecureContext;
    facts.hasApi = typeof navigator.mediaDevices?.getUserMedia === "function";
    if (!facts.secure || !facts.hasApi) return refused(refusalWords(facts));
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    } catch (e) {
      facts.errorName = e instanceof Error ? e.name : "";
      try {
        facts.permission = (await navigator.permissions.query({ name: "camera" as PermissionName })).state;
      } catch {
        /* a browser that will not say: the words fall back to "refused" */
      }
      if (!closed) refused(refusalWords(facts));
      return;
    }
    if (closed) return stopCamera();
    remember("");
    video.srcObject = stream;
    await video.play().catch(() => undefined);
    let read: (v: HTMLVideoElement) => Promise<string>;
    try {
      read = await makeReader();
    } catch {
      if (!closed) say("The reader could not be loaded", ["Check the connection and try again."], [again("Try again")]);
      return;
    }
    if (closed) return stopCamera();
    status.textContent = "Point the camera at a LeanBoard QR code";
    const tick = async () => {
      if (closed || stream === null) return;
      const text = video.readyState >= 2 ? await read(video).catch(() => "") : "";
      if (closed || stream === null) return;
      if (text !== "") return got(text);
      // the next look only after this one has finished: a slow phone is
      // never asked to read two frames at once
      timer = setTimeout(() => void tick(), 180);
    };
    void tick();
  };
  void start(false);
  return close;
}
