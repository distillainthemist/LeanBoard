// Who the signed-in person is, by EVERY address they are known by
// (issue review 2026-11-29, cluster A).
//
// The app knew the signed-in person by their SIGN-IN NAME (the host's
// userPrincipalName) and everybody named on a document by their MAIL
// ADDRESS (what SharePoint returns with a person column and the
// directory returns on a search), and compared the two as if they were
// one. For most people they are. For a person whose mail address
// differs from their sign-in name, every "is this me" test failed — an
// owner was not offered an owner's commands — and nobody could open a
// Teams chat with them.
//
// The ONE rule: `isMe(address)` is true for any address the signed-in
// person is known by; `asMine(address)` turns such an address into the
// sign-in name, so a value read from SharePoint compares equal to the
// viewer wherever it is compared; `isSelf(address, me)` is the test
// for a pure function that was handed the viewer's address. Never
// compare an address with the viewer's by `===` again.
//
// Pure but for its own small state. No imports: the shell loads it.

const low = (s: string | null | undefined): string => (s ?? "").trim().toLowerCase();

let primary = "";
const mine = new Set<string>();

/** The signed-in person: their sign-in name, and any other address
 *  already known for them (the device remembers them between visits). */
export function setIdentity(signInName: string, others: string[] = []): void {
  primary = low(signInName);
  mine.clear();
  if (primary !== "") mine.add(primary);
  addMyAddresses(others);
}

/** More addresses for the signed-in person (their roster row's, their
 *  directory mail address). Returns true if any was new. */
export function addMyAddresses(addresses: (string | null | undefined)[]): boolean {
  let grew = false;
  for (const a of addresses) {
    const v = low(a);
    // an address, not a name or an id
    if (v === "" || !v.includes("@") || mine.has(v)) continue;
    mine.add(v);
    grew = true;
  }
  return grew;
}

export function myAddresses(): string[] {
  return [...mine];
}

/** Is this address the signed-in person's? */
export function isMe(address: string | null | undefined): boolean {
  const v = low(address);
  return v !== "" && mine.has(v);
}

/** The test for a function that was handed the viewer's address: the
 *  address is that one, or any other the viewer is known by. With no
 *  identity set (a test, the harness) it is plain equality. */
export function isSelf(address: string | null | undefined, me: string | null | undefined): boolean {
  const a = low(address);
  if (a === "") return false;
  return a === low(me) || mine.has(a);
}

/** An address as the app compares it: the signed-in person's own
 *  addresses all read as their sign-in name; anyone else's is left as
 *  it is (lower-cased, as the callers already do). */
export function asMine(address: string): string {
  const v = low(address);
  return primary !== "" && mine.has(v) ? primary : v;
}

// ---- remembered on the device, and learnt once ------------------------------

export interface KeyValue {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const keyFor = (objectId: string): string => `ltk-me|${objectId}`;

/** The addresses this device already knows for a person. */
export function rememberedAddresses(store: KeyValue | null, objectId: string): string[] {
  if (store === null || objectId === "") return [];
  try {
    const raw = store.getItem(keyFor(objectId));
    const list = raw !== null ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

let ready: Promise<void> = Promise.resolve();

/** Settled once the person's addresses have been learnt (or could not
 *  be). A screen that asks "is this me" of what it reads waits for it:
 *  on a device that already remembers them it is settled at once. */
export function identityReady(): Promise<void> {
  return ready;
}

/**
 * Learn the signed-in person's other addresses: their roster row's,
 * and their directory profile's mail address and sign-in name. Each
 * source is asked once; one that fails is skipped (the sign-in name
 * alone is then what the app knows, as before). What is learnt is kept
 * on the device, so the next visit knows it before anything is read.
 * Never waits longer than `waitMs` — an identity is not worth a stuck
 * screen.
 */
export function learnMyAddresses(
  objectId: string,
  sources: (() => Promise<(string | null | undefined)[]>)[],
  store: KeyValue | null,
  waitMs = 4000
): Promise<void> {
  const known = mine.size > 1; // the device remembered them
  const work = (async () => {
    const found = await Promise.all(sources.map((s) => s().catch(() => [] as string[])));
    if (addMyAddresses(found.flat()) && store !== null && objectId !== "") {
      try {
        store.setItem(keyFor(objectId), JSON.stringify(myAddresses()));
      } catch {
        /* nowhere to keep them: they are learnt again next visit */
      }
    }
  })();
  const bounded = Promise.race([work, new Promise<void>((r) => setTimeout(r, waitMs))]).catch(() => undefined);
  // already remembered: nothing waits; the sources still refresh behind
  ready = known ? Promise.resolve() : bounded;
  return bounded;
}
