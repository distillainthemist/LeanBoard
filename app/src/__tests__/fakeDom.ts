// A page small enough for the node tests: the card editors draw on it and
// are pressed as a person would. Only what they use; layout is all noughts.

type Fn = (e: FakeEvent) => void;
export interface FakeEvent {
  type: string;
  target: FakeEl;
  defaultPrevented: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
  [k: string]: unknown;
}

const kebab = (k: string): string => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

class FakeNode {
  parentNode: FakeEl | null = null;
  constructor(public data = "") {}
  get parentElement(): FakeEl | null {
    return this.parentNode;
  }
  get textContent(): string {
    return this.data;
  }
  set textContent(v: string) {
    this.data = v;
  }
  remove(): void {
    if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((n) => n !== this);
    this.parentNode = null;
  }
  get isConnected(): boolean {
    let n: FakeNode | null = this;
    while (n.parentNode) n = n.parentNode;
    return n === (doc.body as FakeNode) || n === (doc.head as FakeNode);
  }
}

export class FakeEl extends FakeNode {
  childNodes: FakeNode[] = [];
  attrs = new Map<string, string>();
  value = "";
  checked = false;
  disabled = false;
  type = "";
  heard = new Map<string, Fn[]>();
  style = new Proxy({ setProperty: () => undefined, removeProperty: () => undefined, getPropertyValue: () => "" } as Record<string, unknown>, {});
  dataset = new Proxy({} as Record<string, string>, {
    get: (_, k: string) => this.attrs.get(`data-${kebab(k)}`),
    set: (_, k: string, v: string) => (this.attrs.set(`data-${kebab(k)}`, String(v)), true),
    deleteProperty: (_, k: string) => (this.attrs.delete(`data-${kebab(k)}`), true),
  });
  classList = {
    add: (...c: string[]) => void (this.className = [...new Set([...this.classes, ...c])].join(" ")),
    remove: (...c: string[]) => void (this.className = this.classes.filter((x) => !c.includes(x)).join(" ")),
    contains: (c: string) => this.classes.includes(c),
    toggle: (c: string, on = !this.classes.includes(c)) => (on ? this.classList.add(c) : this.classList.remove(c), on),
  };
  className = "";
  innerHTML = "";
  viewBox = { baseVal: { width: 0, height: 0 } };
  [k: string]: unknown;
  constructor(readonly tag: string) {
    super();
  }
  get tagName(): string {
    return this.tag.toUpperCase();
  }
  get classes(): string[] {
    return `${this.className} ${this.attrs.get("class") ?? ""}`.split(/\s+/).filter((c) => c !== "");
  }
  get children(): FakeEl[] {
    return this.childNodes.filter((n): n is FakeEl => n instanceof FakeEl);
  }
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }
  get nextSibling(): FakeNode | null {
    const all = this.parentNode?.childNodes ?? [];
    return all[all.indexOf(this) + 1] ?? null;
  }
  get ownerDocument(): unknown {
    return doc;
  }
  get textContent(): string {
    return this.childNodes.map((n) => n.textContent).join("");
  }
  set textContent(v: string) {
    this.childNodes = [];
    if (v !== "") this.append(v);
  }
  insertBefore(n: FakeNode, before: FakeNode | null): FakeNode {
    n.remove();
    const at = before ? this.childNodes.indexOf(before) : -1;
    this.childNodes.splice(at < 0 ? this.childNodes.length : at, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n: FakeNode): FakeNode {
    return this.insertBefore(n, null);
  }
  append(...ns: (FakeNode | string)[]): void {
    for (const n of ns) this.appendChild(typeof n === "string" ? new FakeNode(n) : n);
  }
  prepend(n: FakeNode): void {
    this.insertBefore(n, this.firstChild);
  }
  after(n: FakeNode): void {
    this.parentNode?.insertBefore(n, this.nextSibling);
  }
  cloneNode(): FakeEl {
    const c = new FakeEl(this.tag);
    c.className = this.className;
    c.attrs = new Map(this.attrs);
    c.append(...this.childNodes.map((n) => (n instanceof FakeEl ? n.cloneNode() : new FakeNode(n.data))));
    return c;
  }
  before(n: FakeNode): void {
    this.parentNode?.insertBefore(n, this);
  }
  replaceWith(n: FakeNode): void {
    this.parentNode?.insertBefore(n, this);
    this.remove();
  }
  replaceChildren(...ns: FakeNode[]): void {
    for (const c of [...this.childNodes]) c.remove();
    this.append(...ns);
  }
  removeChild(n: FakeNode): void {
    n.remove();
  }
  setAttribute(k: string, v: string): void {
    this.attrs.set(k, String(v));
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }
  removeAttribute(k: string): void {
    this.attrs.delete(k);
  }
  contains(n: FakeNode | null): boolean {
    for (let at = n; at; at = at.parentNode) if (at === this) return true;
    return false;
  }
  addEventListener(t: string, f: Fn): void {
    this.heard.set(t, [...(this.heard.get(t) ?? []), f]);
  }
  removeEventListener(t: string, f: Fn): void {
    this.heard.set(t, (this.heard.get(t) ?? []).filter((x) => x !== f));
  }
  /** The event, on this and on what it is in. */
  fire(type: string, more: object = {}): void {
    let stopped = false;
    const e: FakeEvent = { type, target: this, defaultPrevented: false, preventDefault: () => void (e.defaultPrevented = true), stopPropagation: () => void (stopped = true), ...more };
    for (let at: FakeEl | null = this; at && !stopped; at = at.parentNode) for (const f of [...(at.heard.get(type) ?? [])]) f(e);
  }
  dispatchEvent(): void {}
  click(): void {
    if (this.disabled) return;
    if (this.type === "checkbox") {
      this.checked = !this.checked;
      this.fire("change");
    }
    this.fire("click");
  }
  focus(): void {
    doc.activeElement = this;
  }
  select(): void {}
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
  clientWidth = 0;
  clientHeight = 0;
  matches(sel: string): boolean {
    return sel.split(",").some((one) => this.is(one.trim().split(/\s+(?![^[]*\])/)));
  }
  private is(path: string[]): boolean {
    const last = path[path.length - 1];
    if (!this.one(last)) return false;
    if (path.length === 1) return true;
    const rest = path.slice(0, -1).filter((p) => p !== ">");
    for (let at = this.parentNode; at; at = at.parentNode) if (at.is(rest)) return true;
    return false;
  }
  private one(sel: string): boolean {
    if (sel === ":scope") return true;
    const plain = sel.replace(/:not\(\[disabled\]\)/g, "");
    if (plain !== sel && this.disabled) return false;
    const tag = /^[a-z]+/i.exec(plain)?.[0] ?? "";
    if (tag !== "" && tag.toLowerCase() !== this.tag.toLowerCase()) return false;
    for (const m of plain.matchAll(/\.([\w-]+)/g)) if (!this.classes.includes(m[1])) return false;
    for (const m of plain.matchAll(/\[([\w-]+)(?:="?([^"\]]*)"?)?\]/g)) {
      const v = m[1] === "type" ? this.type : m[1] === "contenteditable" ? (this.contentEditable as string | undefined) : this.attrs.get(m[1]);
      if (v === undefined || (m[2] !== undefined && v !== m[2])) return false;
    }
    return true;
  }
  querySelectorAll(sel: string): FakeEl[] {
    return this.children.flatMap((c) => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]);
  }
  querySelector(sel: string): FakeEl | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  closest(sel: string): FakeEl | null {
    for (let at: FakeEl | null = this; at; at = at.parentNode) if (at.matches(sel)) return at;
    return null;
  }
}

const doc = {
  body: null as unknown as FakeEl,
  head: null as unknown as FakeEl,
  activeElement: null as FakeEl | null,
  visibilityState: "visible",
  createElement: (t: string) => new FakeEl(t),
  createElementNS: (_: string, t: string) => new FakeEl(t),
  createTextNode: (t: string) => new FakeNode(t),
  getElementById: (id: string): FakeEl | null => doc.head.children.find((x) => x.id === id) ?? null,
  querySelector: (sel: string) => doc.body.querySelector(sel),
  querySelectorAll: (sel: string) => doc.body.querySelectorAll(sel),
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => true,
  fullscreenElement: null,
};

/** Put the page in place of the browser's. Call before the editors load. */
export function fakePage(): void {
  doc.body = new FakeEl("body");
  doc.head = new FakeEl("head");
  doc.activeElement = doc.body;
  const win = Object.assign(new EventTarget(), { location: { hash: "", href: "http://x/", search: "" }, setTimeout, clearTimeout, getSelection: () => null });
  const kept = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  Object.assign(doc, { documentElement: new FakeEl("html") });
  Object.assign(globalThis, { getComputedStyle: () => ({ getPropertyValue: () => "" }), document: doc, window: win, CustomEvent: class extends Event {}, HTMLElement: FakeEl, Element: FakeEl, HTMLInputElement: FakeEl, SVGGElement: FakeEl, localStorage: kept, sessionStorage: kept });
}

/** A box on the page to mount a card in. */
export function box(): FakeEl {
  const h = new FakeEl("div");
  doc.body.appendChild(h);
  return h;
}

/** The button with these words. */
export const button = (inside: FakeEl, words: string | RegExp): FakeEl => {
  const b = inside.querySelectorAll("button").find((x) => (typeof words === "string" ? x.textContent.trim() === words : words.test(x.textContent)));
  if (!b) throw new Error(`no button ${String(words)}: ${inside.querySelectorAll("button").map((x) => x.textContent).join(" | ")}`);
  return b;
};
