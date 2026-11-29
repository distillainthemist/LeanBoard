// Who the signed-in person is, by every address (identity.ts) — issue
// review 2026-11-29, cluster A: an owner whose mail address differs
// from his sign-in name was not treated as the owner.

import { beforeEach, describe, expect, it } from "vitest";
import { addMyAddresses, asMine, identityReady, isMe, isSelf, learnMyAddresses, myAddresses, rememberedAddresses, setIdentity } from "../identity";

const UPN = "mshort@example.com";
const MAIL = "Morgan.Short@example.com";
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

beforeEach(() => setIdentity(""));

describe("is this me", () => {
  it("with nothing known, a function handed the viewer's address compares plainly", () => {
    expect(isMe(UPN)).toBe(false);
    expect(isSelf(UPN, UPN.toUpperCase())).toBe(true);
    expect(isSelf(MAIL, UPN)).toBe(false);
    expect(isSelf("", "")).toBe(false);
    expect(asMine(" Someone@Example.com ")).toBe("someone@example.com");
  });

  it("the sign-in name and the mail address are both the person", () => {
    setIdentity(UPN, [MAIL]);
    expect(isMe(MAIL)).toBe(true);
    expect(isMe(" MSHORT@example.com")).toBe(true);
    expect(isMe("other@example.com")).toBe(false);
    expect(isSelf(MAIL, UPN)).toBe(true);
    expect(isSelf("other@example.com", UPN)).toBe(false);
    // read from SharePoint by mail address, compared as the sign-in name
    expect(asMine(MAIL)).toBe(UPN);
    expect(asMine("other@example.com")).toBe("other@example.com");
    expect(["someone@example.com", asMine(MAIL)].includes(UPN)).toBe(true);
  });

  it("takes addresses only, once each", () => {
    setIdentity(UPN);
    expect(addMyAddresses(["Morgan Short", "", null, MAIL, MAIL.toLowerCase()])).toBe(true);
    expect(myAddresses()).toEqual([UPN, MAIL.toLowerCase()]);
    expect(addMyAddresses([MAIL])).toBe(false);
  });
});

describe("learning the person's addresses", () => {
  it("asks each source once, skips one that fails, and remembers what it learnt", async () => {
    setIdentity(UPN);
    const store = mem();
    await learnMyAddresses("oid-1", [async () => [UPN], async () => { throw new Error("offline"); }, async () => [MAIL, undefined]], store);
    await identityReady();
    expect(isMe(MAIL)).toBe(true);
    expect(rememberedAddresses(store, "oid-1")).toEqual([UPN, MAIL.toLowerCase()]);
    expect(rememberedAddresses(store, "oid-2")).toEqual([]);
    expect(rememberedAddresses(null, "oid-1")).toEqual([]);
  });

  it("a device that remembers them makes nothing wait", async () => {
    const store = mem();
    store.setItem("ltk-me|oid-1", JSON.stringify([UPN, MAIL]));
    setIdentity(UPN, rememberedAddresses(store, "oid-1"));
    expect(isMe(MAIL)).toBe(true);
    let release: () => void = () => undefined;
    void learnMyAddresses("oid-1", [() => new Promise<string[]>((r) => (release = () => r([])))], store);
    // settled although the source has not answered
    await identityReady();
    release();
  });

  it("never waits longer than it is told to", async () => {
    setIdentity(UPN);
    const t0 = Date.now();
    await learnMyAddresses("oid-1", [() => new Promise<string[]>(() => undefined)], null, 30);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(myAddresses()).toEqual([UPN]);
  });

  it("reads a spoiled memory as nothing", () => {
    const store = mem();
    store.setItem("ltk-me|oid-1", "{not json");
    expect(rememberedAddresses(store, "oid-1")).toEqual([]);
  });
});
