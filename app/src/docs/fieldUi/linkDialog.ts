// "Link and QR code" (field-interface-plan-2026-11-29.md, stage 4, item
// 9): the link and the code for an interface, or for any place inside
// it, and a picture of the code to print. A code points at the
// interface's fixed id and a tile's term id, so renaming, reordering or
// adding tiles never breaks one that is already on a wall.

import { copyText } from "../../../../shared/ui/clipboard";
import { clear, el } from "../../../../shared/ui/dom";
import { qrMatrix, qrSvg } from "../../../../shared/ui/qr";
import { placeWords } from "./builderModel";
import { FieldInterface, PICK_ALL, PICK_OTHER, cleanPicks, picksAfter, stepHeading, tileName, tilesAt } from "./model";

/** The code as a picture: the code, the interface's name under it, and
 *  the place under that. null = the link is too long for a code. */
export function codePicture(link: string, name: string, place: string, scale = 10): HTMLCanvasElement | null {
  const m = qrMatrix(link);
  if (m === null) return null;
  const quiet = 4;
  const qr = (m.length + quiet * 2) * scale;
  const line = scale * 4;
  const canvas = document.createElement("canvas");
  canvas.width = qr;
  canvas.height = qr + line * (place !== "" ? 2 : 1) + scale * 2;
  const g = canvas.getContext("2d");
  if (g === null) return null;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#000";
  m.forEach((row, y) => row.forEach((on, x) => on && g.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale)));
  g.textAlign = "center";
  g.textBaseline = "middle";
  const write = (text: string, y: number, weight: number, start: number) => {
    let size = start;
    do {
      g.font = `${weight} ${size}px -apple-system, "Segoe UI", Roboto, sans-serif`;
      size -= 1;
    } while (size > 9 && g.measureText(text).width > canvas.width - scale * 4);
    g.fillText(text, canvas.width / 2, y);
  };
  write(name, qr + line / 2, 700, Math.round(scale * 2.6));
  if (place !== "") write(place, qr + line * 1.5, 400, Math.round(scale * 2.2));
  return canvas;
}

const fileName = (name: string, place: string): string => `${[name, place].filter((s) => s !== "").join(" - ").replace(/[^\w -]+/g, "").replace(/\s+/g, " ").trim() || "interface"}.png`;

export function openLinkDialog(o: { d: FieldInterface; picks: string[]; linkTo: (id: string, picks: string[]) => string; codeTo?: (id: string, picks: string[]) => string; unsaved: boolean }): void {
  const { d } = o;
  let picks = cleanPicks(d, o.picks);
  const overlay = el("div", "app-modal-overlay app-modal-top");
  const box = el("div", "app-modal app-fb-linkbox");
  box.appendChild(el("div", "app-modal-title", "Link and QR code"));
  if (o.unsaved) box.appendChild(el("div", "app-fb-warn", "Save the interface first. Until then its link opens nothing."));
  const steps = el("div", "app-fb-linksteps");
  const code = el("div", "app-fb-linkcode");
  const linkBox = el("input", "app-input app-fb-linktext") as HTMLInputElement;
  linkBox.readOnly = true;
  linkBox.setAttribute("aria-label", "Link");
  const footer = el("div", "app-modal-footer");
  const close = el("button", "app-link", "Close") as HTMLButtonElement;
  close.type = "button";
  const copy = el("button", "app-btn", "Copy link") as HTMLButtonElement;
  copy.type = "button";
  const save = el("button", "app-btn app-btn-primary", "Download picture") as HTMLButtonElement;
  save.type = "button";
  footer.append(close, copy, save);
  box.append(steps, code, linkBox, footer);

  const done = () => {
    overlay.remove();
    document.removeEventListener("keydown", onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      done();
    }
  };
  close.addEventListener("click", done);

  const paint = () => {
    clear(steps);
    // one select per step, each offering what the page would offer there
    for (let n = 0; n < d.steps.length && n <= picks.length; n++) {
      const row = el("label", "app-field");
      row.appendChild(el("span", "app-field-label", stepHeading(d, n)));
      const sel = el("select", "app-input") as HTMLSelectElement;
      sel.appendChild(new Option(n === 0 ? "The interface's first page" : "Stop here", ""));
      for (const t of tilesAt(d, n, picks)) sel.appendChild(new Option(tileName(t), t.id));
      if (d.steps[n].other) sel.appendChild(new Option("Other", PICK_OTHER));
      if (d.steps[n].all) sel.appendChild(new Option("All", PICK_ALL));
      sel.value = picks[n] ?? "";
      sel.addEventListener("change", () => {
        picks = sel.value === "" ? picks.slice(0, n) : picksAfter(d, picks, n, sel.value);
        paint();
      });
      row.appendChild(sel);
      steps.appendChild(row);
    }
    const link = o.linkTo(d.id, picks);
    // the CODE is for a phone's camera: it carries the Power Apps mobile
    // link, which opens the app and not the browser; the link box and
    // "Copy link" keep the web link, which a laptop can follow
    const coded = o.codeTo?.(d.id, picks) || link;
    const place = placeWords(d, picks);
    clear(code);
    const svg = qrSvg(coded, 220);
    if (svg !== null) code.appendChild(svg);
    else code.appendChild(el("div", "app-settings-note", "This link is too long for a code."));
    code.append(el("div", "app-fb-linkname", d.name), el("div", "app-fb-linkplace", place !== "" ? place : "First page"));
    if (coded !== link) code.appendChild(el("div", "app-fb-linknote", "The code opens the Power Apps app on a phone. The link below is for a browser."));
    linkBox.value = link;
    copy.textContent = "Copy link";
    copy.onclick = () => {
      void copyText(link).then((ok) => {
        copy.textContent = ok ? "Link copied" : "Could not copy the link";
      });
    };
    save.disabled = svg === null;
    save.onclick = () => {
      const canvas = codePicture(coded, d.name, place);
      canvas?.toBlob((blob) => {
        if (blob === null) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fileName(d.name, place);
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }, "image/png");
    };
  };
  paint();
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  document.addEventListener("keydown", onKey, true);
  save.focus();
}
