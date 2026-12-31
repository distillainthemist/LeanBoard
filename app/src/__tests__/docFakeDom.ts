// Just enough of a page for a dialog to be opened, read and pressed in a
// test that runs in node. Not a browser: nothing is laid out or focused.

type Handler = (e: unknown) => void;
export class FakeEl {
  children: FakeEl[] = [];
  parentElement: FakeEl | null = null;
  className = "";
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  value = "";
  checked = false;
  disabled = false;
  private own = "";
  private on = new Map<string, Handler[]>();
  constructor(readonly tagName: string) {}
  get classList() {
    const set = () => new Set(this.className.split(/\s+/).filter((x) => x !== ""));
    const put = (s: Set<string>) => (this.className = [...s].join(" "));
    return {
      add: (c: string) => void put(set().add(c)),
      remove: (c: string) => {
        const s = set();
        s.delete(c);
        put(s);
      },
      contains: (c: string) => set().has(c),
      toggle: (c: string, on?: boolean) => {
        const s = set();
        if (on ?? !s.has(c)) s.add(c);
        else s.delete(c);
        put(s);
      },
    };
  }
  get textContent(): string {
    return this.own + this.children.map((c) => c.textContent).join("");
  }
  set textContent(t: string) {
    this.own = t;
    this.children = [];
  }
  get options(): FakeEl[] {
    return this.all().filter((c) => c.tagName === "option");
  }
  get childElementCount(): number {
    return this.children.length;
  }
  get firstChild(): FakeEl | null {
    return this.children[0] ?? null;
  }
  get previousElementSibling(): FakeEl | null {
    const all = this.parentElement?.children ?? [];
    return all[all.indexOf(this) - 1] ?? null;
  }
  get isConnected(): boolean {
    return this.parentElement !== null ? this.parentElement.isConnected : this.tagName === "host";
  }
  private adopt(c: FakeEl | string): FakeEl {
    const n = typeof c === "string" ? Object.assign(new FakeEl("#text"), { own: c }) : c;
    n.remove();
    n.parentElement = this;
    return n;
  }
  append(...cs: (FakeEl | string)[]) {
    for (const c of cs) this.children.push(this.adopt(c));
  }
  appendChild(c: FakeEl) {
    this.append(c);
    return c;
  }
  insertBefore(c: FakeEl, before: FakeEl | null) {
    const n = this.adopt(c);
    const at = before === null ? -1 : this.children.indexOf(before);
    this.children.splice(at < 0 ? this.children.length : at, 0, n);
    return c;
  }
  insertAdjacentElement(where: string, c: FakeEl) {
    const p = this.parentElement!;
    p.insertBefore(c, where === "afterend" ? (p.children[p.children.indexOf(this) + 1] ?? null) : this);
  }
  removeChild(c: FakeEl) {
    c.remove();
  }
  remove() {
    if (this.parentElement !== null) this.parentElement.children = this.parentElement.children.filter((x) => x !== this);
    this.parentElement = null;
  }
  setAttribute() {}
  removeAttribute() {}
  getAttribute() {
    return null;
  }
  focus() {}
  select() {}
  scrollIntoView() {}
  contains() {
    return false;
  }
  addEventListener(k: string, f: Handler) {
    this.on.set(k, [...(this.on.get(k) ?? []), f]);
  }
  removeEventListener() {}
  fire(k: string) {
    for (const f of this.on.get(k) ?? []) f({ target: this, stopPropagation() {}, preventDefault() {} });
  }
  click() {
    if (!this.disabled) this.fire("click");
  }
  all(): FakeEl[] {
    return this.children.flatMap((c) => [c, ...c.all()]);
  }
  querySelectorAll(sel: string): FakeEl[] {
    const want = sel.split(",").map((x) => x.trim().split(/[\s:]/)[0]);
    return this.all().filter((c) => want.some((w) => (w.startsWith(".") ? w.slice(1).split(".").every((k) => c.classList.contains(k)) : c.tagName === w)));
  }
  querySelector(sel: string): FakeEl | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  /** The button that says so. */
  button(label: string): FakeEl {
    const b = this.all().find((c) => c.tagName === "button" && c.textContent === label && c.style.display !== "none");
    if (b === undefined) throw new Error(`no button "${label}"`);
    return b;
  }
}

/** Put the page in place; hands back an element that is on it. */
export function fakePage(): FakeEl {
  const g = globalThis as unknown as Record<string, unknown>;
  g.HTMLElement = FakeEl;
  g.HTMLDetailsElement = class {};
  g.Option = class extends FakeEl {
    constructor(text: string, value: string) {
      super("option");
      this.textContent = text;
      this.value = value;
    }
  };
  g.document = {
    createElement: (t: string) => new FakeEl(t),
    createElementNS: (_n: string, t: string) => new FakeEl(t),
    createTextNode: (t: string) => Object.assign(new FakeEl("#text"), { own: t }),
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    activeElement: null,
    body: new FakeEl("host"),
  };
  g.window = globalThis;
  return new FakeEl("host");
}
