// Standard Documents Phase 3: view encode/decode (the shared-link
// payload), saved-view and favourites round-trips, CSV escaping.

import { describe, expect, it } from "vitest";
import {
  decodeDocView,
  emptyDocView,
  encodeDocView,
  parseDocViews,
  parseFavDocs,
  serializeDocViews,
  libsToOpen,
  libsToSave,
  orgPicksToSave,
  serializeFavDocs,
  viewOrgPicks,
  toCsv,
  viewFromPaste,
} from "../docs/views";

describe("view link payload", () => {
  it("round-trips the full state, dropping the name (links carry state, not ids)", () => {
    const v = {
      name: "My casting view",
      listId: "l1",
      libs: [] as string[],
      query: "sop",
      contents: true,
      nonCurrent: true,
      orgTermId: "t9",
      orgPath: ["Bell Bay", "Casting"],
      orgPicks: [] as { col: string; termId: string; path: string[]; only?: boolean }[],
      filters: [{ col: "DMSProcess", termId: "p3", path: ["Casting", "Rodding"] }] as { col: string; termId: string; path: string[]; only?: boolean }[],
      columns: ["DMSStatus", "Modified"],
      groupBy: "DMSProcess",
      modifiedDays: 30,
      modifiedFrom: "",
      modifiedTo: "",
      dates: [{ col: "DMSEffectiveDate", from: "2025-01-01", to: "2025-03-31" }],
      // B1 (several terms per column), B6 (people + presence) — 2026-10-06
      people: [{ col: "DMSOwner", text: "Sam" }],
      present: ["DMSLinkedDocuments"],
    };
    const back = decodeDocView(encodeDocView(v));
    expect(back).toEqual({ ...v, name: "" });
    const two = decodeDocView(encodeDocView({ ...v, filters: [...v.filters, { col: "DMSProcess", termId: "p4", path: ["Casting", "Baking"] }] }));
    expect(two.filters.map((f) => f.termId)).toEqual(["p3", "p4"]);
  });

  it("a pre-3a payload keeps opening — new fields default empty", () => {
    // exactly what a v0.20–v0.23 link carries
    const legacy = '{"l":"l1","q":"sop","c":1,"o":"t9","p":["Bell Bay"]}';
    const v = decodeDocView(legacy);
    expect(v.listId).toBe("l1");
    expect(v.orgTermId).toBe("t9");
    expect(v.filters).toEqual([]);
    expect(v.columns).toEqual([]);
    expect(v.groupBy).toBe("");
    expect(v.modifiedDays).toBe(0);
    // and a filter entry missing its column or term is dropped, not kept broken
    const partial = decodeDocView('{"f":[{"c":"DMSProcess"},{"c":"A","t":"t1"}]}');
    expect(partial.filters).toEqual([{ col: "A", termId: "t1", path: [] }]);
  });

  it("an empty view encodes tiny and decodes to defaults", () => {
    expect(encodeDocView(emptyDocView())).toBe("{}");
    expect(decodeDocView("{}")).toEqual(emptyDocView());
  });

  it("a mangled link opens the plain area rather than throwing", () => {
    expect(decodeDocView("not json")).toEqual(emptyDocView());
    expect(decodeDocView("")).toEqual(emptyDocView());
  });
});

// Issue review 2026-12-02, issue 6.
describe("an only pick and every organisation pick ride the view", () => {
  const proc = { col: "DMSType", termId: "proc", path: ["Controlled Document", "Procedure"] };
  it("an only pick round-trips; a whole pick is stored exactly as it always was", () => {
    const v = { ...emptyDocView(), filters: [{ ...proc, only: true }, { col: "DMSType", termId: "csp", path: ["Controlled Document", "Procedure", "Confined Space Procedure"] }] };
    const raw = encodeDocView(v);
    expect(JSON.parse(raw).f).toEqual([
      { c: "DMSType", t: "proc", p: ["Controlled Document", "Procedure"], o: 1 },
      { c: "DMSType", t: "csp", p: ["Controlled Document", "Procedure", "Confined Space Procedure"] },
    ]);
    expect(decodeDocView(raw).filters).toEqual(v.filters);
  });
  it("a view from before has no marker: every pick is the whole branch", () => {
    const old = decodeDocView('{"o":"t9","p":["Bell Bay"],"f":[{"c":"DMSType","t":"proc","p":["Procedure"]}]}');
    expect(old.filters).toEqual([{ col: "DMSType", termId: "proc", path: ["Procedure"] }]);
    expect(old.orgPicks).toEqual([]);
    expect(viewOrgPicks(old)).toEqual([{ col: "", termId: "t9", path: ["Bell Bay"] }]);
  });
  it("one whole organisation pick is stored in its old slot alone", () => {
    const saved = orgPicksToSave([{ col: "", termId: "t9", path: ["Bell Bay"] }]);
    expect(saved).toEqual({ orgTermId: "t9", orgPath: ["Bell Bay"], orgPicks: [] });
    expect(encodeDocView({ ...emptyDocView(), ...saved })).toBe('{"o":"t9","p":["Bell Bay"]}');
  });
  it("several organisation picks all come back — the first still in the old slot", () => {
    const picks = [
      { col: "", termId: "bb", path: ["Bell Bay"], only: true },
      { col: "", termId: "cast", path: ["Bell Bay", "Casting"] },
      { col: "", termId: "pot", path: ["Bell Bay", "Potlines"] },
    ];
    const v = { ...emptyDocView(), ...orgPicksToSave(picks) };
    expect(v.orgTermId).toBe("bb");
    const back = decodeDocView(encodeDocView(v));
    expect(viewOrgPicks(back)).toEqual(picks);
    expect(back.orgTermId).toBe("bb");
  });
  it("no organisation pick is no slot and no list", () => {
    expect(orgPicksToSave([])).toEqual({ orgTermId: "", orgPath: [], orgPicks: [] });
    expect(viewOrgPicks(emptyDocView())).toEqual([]);
  });
});

describe("viewFromPaste (doc-cards plan A)", () => {
  const encoded = encodeDocView({
    ...emptyDocView(),
    listId: "l1",
    orgTermId: "t9",
    orgPath: ["Bell Bay", "Casting line"],
  });

  it("accepts the full player link Copy link produces", () => {
    // exactly how docsViewUrl builds it: URLSearchParams, which writes
    // the payload's spaces as +
    const link =
      "https://apps.powerapps.com/play/e/env1/app/app1?tenantId=ten1&" +
      new URLSearchParams({ docview: encoded }).toString() +
      "#/";
    const v = viewFromPaste(link);
    expect(v?.listId).toBe("l1");
    expect(v?.orgTermId).toBe("t9");
    // + decodes back to the space it stood for
    expect(v?.orgPath).toEqual(["Bell Bay", "Casting line"]);
  });

  it("accepts the raw payload and its URL-encoded form", () => {
    expect(viewFromPaste(encoded)?.orgTermId).toBe("t9");
    expect(viewFromPaste(encodeURIComponent(encoded))?.orgTermId).toBe("t9");
  });

  it("garbage is null, never an empty view that shows everything", () => {
    expect(viewFromPaste("")).toBeNull();
    expect(viewFromPaste("not a link")).toBeNull();
    expect(viewFromPaste("https://example.com/?other=1")).toBeNull();
    expect(viewFromPaste("%E0%A4%A")).toBeNull(); // malformed escape
  });
});

describe("saved lists", () => {
  it("saved views round-trip and drop nameless entries", () => {
    const views = [
      { ...emptyDocView(), name: "A", listId: "l1" },
      { ...emptyDocView(), name: "", query: "orphan" },
    ];
    const back = parseDocViews(serializeDocViews(views));
    expect(back).toHaveLength(1);
    expect(back[0].name).toBe("A");
    expect(parseDocViews("garbage")).toEqual([]);
  });

  it("favourites round-trip and drop broken entries", () => {
    const favs = [
      { uniqueId: "u1", name: "A.pdf", ext: "pdf", serverUrl: "/s/A.pdf", listId: "l1" },
    ];
    expect(parseFavDocs(serializeFavDocs(favs))).toEqual(favs);
    expect(parseFavDocs('[{"name":"no id"}]')).toEqual([]);
    expect(parseFavDocs(null)).toEqual([]);
  });
});

describe("register CSV (FR-RP-008)", () => {
  it("escapes commas, quotes and newlines", () => {
    const csv = toCsv(
      ["Document", "Owner"],
      [
        ["Plain.docx", "Ben"],
        ['He said "go", then', "a,b"],
        ["Multi\nline", "ok"],
      ]
    );
    expect(csv.split("\r\n")[0]).toBe("Document,Owner");
    expect(csv).toContain('"He said ""go"", then","a,b"');
    expect(csv).toContain('"Multi\nline",ok');
  });
});

describe("DocUiPrefs (Vault V1, ben_docuijson)", () => {
  it("round-trips the presentation state", async () => {
    const { parseDocUiPrefs, serializeDocUiPrefs } = await import("../docs/views");
    const ui = {
      libraries: ["list-a", "list-b"],
      viewMode: "tiles",
      density: "compact",
      collapsed: { "set-1": ["Brisbane", "Brisbane Packaging"] },
      navHidden: true,
      navWidth: 340,
      standing: null,
      // the person's own columns and the folded Libraries card (R6)
      columns: ["__name", "__library", "DMSOwner", "Modified"],
      libsFolded: true,
    };
    expect(parseDocUiPrefs(serializeDocUiPrefs(ui))).toEqual(ui);
    // a row saved before R6 has neither: the default columns, the card open
    const old = parseDocUiPrefs(JSON.stringify({ libs: ["list-a"] }));
    expect([old.columns, old.libsFolded]).toEqual([[], false]);
    // an out-of-range width is the default (issue 17)
    expect(parseDocUiPrefs(serializeDocUiPrefs({ ...ui, navWidth: 90 })).navWidth).toBe(0);
  });
  it("the register opens with a view's own columns, else the person's (reports 4 and 26)", async () => {
    const { columnsToShow } = await import("../docs/views");
    const mine = ["__name", "DMSOwner"];
    // no view open: the person's
    expect(columnsToShow(null, mine)).toEqual(mine);
    // a view that names columns shows its own while it is open
    expect(columnsToShow({ columns: ["__name", "DMSStatus"] }, mine)).toEqual(["__name", "DMSStatus"]);
    // a view that names none (a library change carrying the screen, a view saved on the default): the person's
    expect(columnsToShow({ columns: [] }, mine)).toEqual(mine);
    // nobody has chosen: the library default
    expect(columnsToShow(null, [])).toEqual([]);
    // "Reset to default" on a named view: the default on screen, the person's set untouched
    expect(columnsToShow({ columns: [] }, mine, true)).toEqual([]);
  });
  it("round-trips the remembered standing, pool unknown included (2026-11-01)", async () => {
    const { parseDocUiPrefs, serializeDocUiPrefs, emptyDocUiPrefs } = await import("../docs/views");
    const base = emptyDocUiPrefs();
    for (const standing of [
      { controller: true, pool: true, at: "2026-11-01T02:00:00.000Z" },
      { controller: false, pool: false, at: "2026-11-01T02:00:00.000Z" },
      { controller: true, pool: null, at: "2026-11-01T02:00:00.000Z" },
    ]) {
      expect(parseDocUiPrefs(serializeDocUiPrefs({ ...base, standing })).standing).toEqual(standing);
    }
    // the compact wire shape stays small and a row without it reads as never recorded
    expect(JSON.parse(serializeDocUiPrefs({ ...base, standing: { controller: true, pool: null, at: "x" } }))).toEqual({ st: { c: 1, at: "x" } });
    expect(parseDocUiPrefs('{"libs":["a"]}').standing).toBeNull();
    expect(parseDocUiPrefs('{"st":"junk"}').standing).toBeNull();
  });
  it("tolerates garbage, blanks, and unknown shapes", async () => {
    const { parseDocUiPrefs, emptyDocUiPrefs } = await import("../docs/views");
    expect(parseDocUiPrefs("")).toEqual(emptyDocUiPrefs());
    expect(parseDocUiPrefs(null)).toEqual(emptyDocUiPrefs());
    expect(parseDocUiPrefs("not json {")).toEqual(emptyDocUiPrefs());
    expect(parseDocUiPrefs("[1,2,3]")).toEqual(emptyDocUiPrefs());
    expect(parseDocUiPrefs('{"libs":"solo","collapsed":{"s":[]}}')).toEqual(
      emptyDocUiPrefs()
    );
  });
  it("serializes the empty state compactly", async () => {
    const { serializeDocUiPrefs, emptyDocUiPrefs } = await import("../docs/views");
    expect(serializeDocUiPrefs(emptyDocUiPrefs())).toBe("{}");
  });
});

describe("date filters ride the view (2026-08-03)", () => {
  it("survives a round trip and drops entries that bound nothing", async () => {
    const { decodeDocView, encodeDocView, emptyDocView } = await import("../docs/views");
    const v = {
      ...emptyDocView(),
      dates: [
        { col: "DMSEffectiveDate", from: "2025-01-01", to: "" },
        { col: "DMSRetainUntil", from: "", to: "2030-12-31" },
      ],
    };
    expect(decodeDocView(encodeDocView(v)).dates).toEqual(v.dates);
    // a saved view whose date filter bounds neither end is not a filter
    const junk = decodeDocView(
      encodeDocView({ ...emptyDocView(), dates: [{ col: "X", from: "", to: "" }] })
    );
    expect(junk.dates).toEqual([]);
  });

  it("a custom modified range rides the view as mf/mt and parses back (2026-10-26 report 5)", async () => {
    const { encodeDocView, decodeDocView, emptyDocView } = await import("../docs/views");
    const v = { ...emptyDocView(), modifiedFrom: "2026-10-01", modifiedTo: "2026-10-15" };
    const raw = encodeDocView(v);
    expect(JSON.parse(raw)).toEqual({ mf: "2026-10-01", mt: "2026-10-15" });
    const back = decodeDocView(raw);
    expect(back.modifiedFrom).toBe("2026-10-01");
    expect(back.modifiedTo).toBe("2026-10-15");
    // one open end is fine; junk is dropped, never kept broken
    expect(decodeDocView('{"mf":"2026-10-01"}').modifiedTo).toBe("");
    expect(decodeDocView('{"mf":"yesterday","mt":"2026-13-99x"}')).toMatchObject({ modifiedFrom: "", modifiedTo: "" });
    expect(emptyDocView().modifiedFrom).toBe("");
  });

});

// issue review 2026-11-30, issue 2: a view saved with three of four
// libraries ticked reopened with all four — it could hold one or none
describe("a view's libraries", () => {
  const ALL = ["L-Controlled", "L-Records", "L-Working", "L-UAT"];

  it("records one library, a SET of them, or nothing for all", () => {
    expect(libsToSave(["L-Records"], ALL)).toEqual({ listId: "L-Records", libs: [] });
    expect(libsToSave(["L-Working", "L-Controlled", "l-records"], ALL)).toEqual({ listId: "", libs: ["l-controlled", "l-records", "l-working"] });
    expect(libsToSave(ALL, ALL)).toEqual({ listId: "", libs: [] });
    expect(libsToSave([], ALL)).toEqual({ listId: "", libs: [] });
  });

  it("the set rides the stored view and the link; one and all are stored as they always were", () => {
    const set = { ...emptyDocView(), name: "BSL", ...libsToSave(["L-Controlled", "L-Records", "L-Working"], ALL) };
    const back = decodeDocView(encodeDocView(set));
    expect(back.libs).toEqual(["l-controlled", "l-records", "l-working"]);
    expect(back.listId).toBe("");
    expect(parseDocViews(serializeDocViews([set]))[0].libs).toEqual(set.libs);
    // byte for byte as before for a view of one library, and of all
    expect(encodeDocView({ ...emptyDocView(), listId: "l1" })).toBe('{"l":"l1"}');
    expect(encodeDocView(emptyDocView())).toBe("{}");
    // a view saved before sets existed reads as "all"
    expect(decodeDocView('{"q":"pump"}').libs).toEqual([]);
    // one library wins over a stray set
    expect(decodeDocView('{"l":"l1","ls":["a","b"]}').libs).toEqual([]);
  });

  it("opens with exactly its libraries, of those the person can see", () => {
    const three = { listId: "", libs: ["l-controlled", "l-records", "l-working"] };
    expect(libsToOpen(three, ALL)).toEqual({ ids: ["L-Controlled", "L-Records", "L-Working"], lost: false });
    // a person who cannot see one of them gets the rest
    expect(libsToOpen(three, ["L-Controlled", "L-Records"])).toEqual({ ids: ["L-Controlled", "L-Records"], lost: false });
    // a library added since is NOT ticked by the view
    expect(libsToOpen(three, [...ALL, "L-New"]).ids).not.toContain("L-New");
    // none of them is here any more: all, and it says so
    expect(libsToOpen(three, ["L-UAT"])).toEqual({ ids: ["L-UAT"], lost: true });
    // one library, and all, as before
    expect(libsToOpen({ listId: "l-records", libs: [] }, ALL)).toEqual({ ids: ["L-Records"], lost: false });
    expect(libsToOpen({ listId: "gone", libs: [] }, ALL)).toEqual({ ids: ALL, lost: true });
    expect(libsToOpen({ listId: "", libs: [] }, ALL)).toEqual({ ids: ALL, lost: false });
  });
});

