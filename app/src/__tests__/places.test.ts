// A place is its id (2026-12-29): what a record means, whatever its names say.
import { describe, expect, it } from "vitest";
import { orgKey, orgRef } from "../../../shared/schema/orgAddress";
import { Place, PlaceBook, NO_PLACES, movedPlace, placesFor, placesIn, placesInText, renamed, sitesInText, TreeSite } from "../../../shared/schema/places";

let n = 0;
const mint = () => `p${++n}`;
const SITES: TreeSite[] = [
  { site: "Weipa", company: "PacOps", archived: false, departments: [{ department: "Mining", areas: ["Bake", "Crush"] }, { department: "Port", areas: ["Bake"] }], teams: [{ department: "Mining", area: "Bake", team: "Red" }] },
  { site: "Gove", company: "PacOps", archived: true, departments: [], teams: [] },
  { site: "Lab", company: "", archived: false, departments: [], teams: [] },
];
const seed = () => new PlaceBook(placesFor(NO_PLACES, ["PacOps", "Atlantic"], SITES, mint));
const at = (b: PlaceBook, ...parts: string[]) => b.named(orgRef(...(parts as [string])))!;
const swap = (b: PlaceBook, ...next: Place[]) => new PlaceBook([...b.list.filter((p) => !next.some((x) => x.id === p.id)), ...next]);
const text = (o: { company: string; site: string; department: string; area: string; team: string }) => orgKey(o);

describe("the places of a tree", () => {
  it("one place an address, under its parent; an archived site stays archived; again = nothing", () => {
    const b = seed();
    expect(b.list.length).toBe(11);
    expect(text(b.address(at(b, "", "Weipa", "Mining", "Bake", "Red")))).toBe("PacOps|Weipa|Mining|Bake|Red");
    expect(at(b, "", "Weipa", "Mining", "Bake").id).not.toBe(at(b, "", "Weipa", "Port", "Bake").id);
    expect(at(b, "", "Gove").archived).toBe(true);
    expect(placesFor(b, ["PacOps", "Atlantic"], SITES, mint)).toEqual([]);
  });
  it("a site moved to another company is one row, and takes everything", () => {
    const b = seed();
    const moved = placesFor(b, ["PacOps", "Atlantic"], SITES.map((s) => (s.site === "Weipa" ? { ...s, company: "Atlantic" } : s)), mint);
    expect(moved.map((p) => p.name)).toEqual(["Weipa"]);
    const after = swap(b, ...moved);
    expect(text(after.now(orgRef("PacOps", "Weipa", "Mining", "Bake"), at(b, "", "Weipa", "Mining", "Bake").id))).toBe("Atlantic|Weipa|Mining|Bake");
  });
  it("a place no longer in the tree is left alone: archiving is asked for", () => {
    const b = seed();
    expect(placesFor(b, ["PacOps", "Atlantic"], SITES.slice(1), mint)).toEqual([]);
  });
});

describe("which place a record means", () => {
  it("follows every rename above it, with an id or without", () => {
    const b = seed();
    const id = at(b, "", "Weipa", "Mining", "Bake").id;
    const after = swap(b, renamed(at(b, "", "Weipa"), "Weipa North"), renamed(at(b, "", "Weipa", "Mining"), "Mine"), renamed(at(b, "PacOps"), "Pacific"));
    const old = orgRef("PacOps", "Weipa", "Mining", "Bake");
    expect(text(after.now(old, id))).toBe("Pacific|Weipa North|Mine|Bake");
    expect(text(after.now(old))).toBe("Pacific|Weipa North|Mine|Bake");
  });
  it("a name given to a NEW place does not take the old place's records", () => {
    const b = seed();
    const bake = at(b, "", "Weipa", "Mining", "Bake");
    const after = swap(b, renamed(bake, "Carbon"), { ...bake, id: "new", was: [], name: "Bake" });
    expect(after.placeOf(orgRef("PacOps", "Weipa", "Mining", "Bake"), bake.id)?.name).toBe("Carbon");
    expect(after.placeOf(orgRef("PacOps", "Weipa", "Mining", "Bake"))?.id).toBe("new");
  });
  it("a build from before ids moved it: the names it wrote stand", () => {
    const b = seed();
    expect(b.placeOf(orgRef("PacOps", "Weipa", "Port", "Bake"), at(b, "", "Weipa", "Mining", "Bake").id)?.id).toBe(at(b, "", "Weipa", "Port", "Bake").id);
    // …up a level too
    expect(b.placeOf(orgRef("PacOps", "Weipa", "Mining"), at(b, "", "Weipa", "Mining", "Bake").id)?.name).toBe("Mining");
  });
  it("names nobody knows: the id if there is one, else unplaced and untouched", () => {
    const b = seed();
    const lost = orgRef("PacOps", "Weipa", "Mnng");
    expect(b.placeOf(lost, at(b, "", "Weipa", "Mining").id)?.name).toBe("Mining");
    expect(b.placeOf(lost)).toBeNull();
    expect(b.now(lost)).toBe(lost);
    expect(NO_PLACES.now(lost, "x")).toBe(lost);
  });
  it("one in use is found before one archived of the same name", () => {
    const b = seed();
    const port = at(b, "", "Weipa", "Port");
    const after = swap(b, { ...port, id: "old", archived: true }, port);
    expect(after.placeOf(orgRef("PacOps", "Weipa", "Port"))?.id).toBe(port.id);
    expect(after.gone(after.get("old")!)).toBe(true);
  });
  it("a loop in the parents never hangs a read", () => {
    const b = new PlaceBook([{ id: "a", parentId: "b", level: "department", name: "A", was: [], archived: false, kept: "" }, { id: "b", parentId: "a", level: "site", name: "B", was: [], archived: false, kept: "" }]);
    expect(b.address(b.get("a")!).department).toBe("A");
    expect(b.gone(b.get("a")!)).toBe(false);
  });
});

describe("keys and queries", () => {
  it("every key a place has had, so an action raised under an old name is found", () => {
    const b = seed();
    const after = swap(b, renamed(at(b, "", "Weipa"), "Weipa North"), renamed(at(b, "", "Weipa", "Mining"), "Mine"));
    const keys = after.keysOf(orgRef("PacOps", "Weipa North", "Mine"));
    expect(keys[0]).toBe("PacOps|Weipa North|Mine|");
    expect(keys).toContain("PacOps|Weipa|Mining|");
    expect(after.siteNames("Weipa North")).toEqual(["Weipa North", "Weipa"]);
    expect(after.keyNow("PacOps|Weipa|Mining|")).toBe("PacOps|Weipa North|Mine|");
  });
  it("a text with no earlier name in it need not be read", () => {
    const b = seed();
    expect(b.mayBeOld('{"site":"Weipa"}')).toBe(false);
    const after = swap(b, renamed(at(b, "", "Weipa"), 'Weipa "N"'), renamed(at(b, "", "Lab"), "Lab 2"));
    expect(after.mayBeOld('{"site":"Weipa"}')).toBe(true);
    expect(after.mayBeOld('{"site":"Gove"}')).toBe(false);
  });
});

describe("places inside a stored text", () => {
  it("a meeting's organisation and the others it shows in, with their ids; the rest untouched", () => {
    const b = seed();
    const after = swap(b, renamed(at(b, "", "Weipa", "Mining"), "Mine"));
    const raw = JSON.stringify({ title: "Mining", meeting: { org: { site: "Weipa", department: "Mining", area: "Bake" }, alsoOrgs: [{ site: "Weipa", department: "Port", area: "" }], participants: [{ who: "Weipa" }] } });
    const out = JSON.parse(placesInText(raw, after)) as { title: string; meeting: { org: Record<string, string>; alsoOrgs: Record<string, string>[]; participants: unknown[] } };
    expect(out.title).toBe("Mining");
    expect(out.meeting.org).toEqual({ site: "Weipa", department: "Mine", area: "Bake", placeId: at(b, "", "Weipa", "Mining", "Bake").id });
    expect(out.meeting.alsoOrgs[0].placeId).toBe(at(b, "", "Weipa", "Port").id);
    expect(out.meeting.participants).toEqual([{ who: "Weipa" }]);
    expect(placesInText(JSON.stringify(out), after)).toBe(JSON.stringify(out));
  });
  it("an id beside old names wins; keys move as values and as names of a map", () => {
    const b = seed();
    const after = swap(b, renamed(at(b, "", "Weipa", "Mining"), "Mine"));
    const v = placesIn({ raisedBy: "PacOps|Weipa|Mining|Bake|Red", order: { "PacOps|Weipa|Mining|": 1 }, other: "a|b" }, after);
    expect(v).toEqual({ raisedBy: "PacOps|Weipa|Mine|Bake|Red", order: { "PacOps|Weipa|Mine|": 1 }, other: "a|b" });
  });
  it("the same object, and the same text, when nothing changes", () => {
    const b = seed();
    const v = { note: "x", list: [1, { who: "a" }] };
    expect(placesIn(v, b)).toBe(v);
    expect(placesInText("not json", b)).toBe("not json");
    expect(placesInText('{"a": 1}', b)).toBe('{"a": 1}');
  });
  it("lists and maps by site name", () => {
    const b = seed();
    const after = swap(b, renamed(at(b, "", "Weipa"), "Weipa North"));
    expect(sitesInText('["Weipa","Gove"]', after)).toBe('["Weipa North","Gove"]');
    expect(sitesInText('{"Weipa":"Safety","Weipa North":"First"}', after)).toBe('{"Weipa North":"First"}');
  });
});

describe("moving everything of a place", () => {
  it("goes to the same names under the other, as far down as there are any", () => {
    const b = seed();
    const mining = at(b, "", "Weipa", "Mining");
    const port = at(b, "", "Weipa", "Port");
    expect(movedPlace(b, at(b, "", "Weipa", "Mining", "Bake", "Red"), mining, port).id).toBe(at(b, "", "Weipa", "Port", "Bake").id);
    expect(movedPlace(b, at(b, "", "Weipa", "Mining", "Crush"), mining, port).id).toBe(port.id);
    expect(movedPlace(b, mining, mining, port).id).toBe(port.id);
  });
});
