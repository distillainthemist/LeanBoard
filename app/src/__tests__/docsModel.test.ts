// Standard Documents mapping model (plan Phase 1): config round-trips,
// tolerant parsing, SharePoint response mapping, column merge, and the
// org ↔ term set drift report.

import { describe, expect, it } from "vitest";
import {
  emptyLibraryConfig,
  fieldsFromResponse,
  librariesFromLists,
  mergeColumns,
  ControlDoc,
  ControlRoles,
  controlHealth,
  hasOutsideApprovers,
  orgDrift,
  orgSetShapeProblem,
  orgSyncPlan,
  libRoleInternal,
  orgTreePaths,
  normaliseMocUrl,
  lifecycleCommandsFor,
  reviewsOutstanding,
  serializeMocRecords,
  parseMocRecords,
  pathKey,
  withCompany,
  orgTreePathsWithCompany,
  tallyByOwner,
  emptyAppDocsConfig,
  parseAppDocsConfig,
  parseLibraryConfig,
  seedDefaultColumns,
  serializeAppDocsConfig,
  serializeLibraryConfig,
  suggestRoles,
} from "../docs/model";

describe("library config", () => {
  it("round-trips through serialize/parse", () => {
    const cfg = {
      title: "Standards",
      columns: [
        { internal: "DMSStatus", label: "Status", available: true, inDefault: true, role: "status", termSetId: "set-1" },
        { internal: "DMSOwner", label: "", available: false, inDefault: false, role: "owner", termSetId: "" },
      ],
      statusColors: { Current: "good", Draft: "neutral" },
      renditionPath: "Renditions",
    };
    expect(parseLibraryConfig(serializeLibraryConfig(cfg))).toEqual(cfg);
  });

  it("serializes sparsely — defaults are omitted", () => {
    const raw = serializeLibraryConfig(emptyLibraryConfig());
    expect(raw).toBe("{}");
    const one = serializeLibraryConfig({
      ...emptyLibraryConfig(),
      columns: [
        { internal: "Title", label: "", available: true, inDefault: false, role: "", termSetId: "" },
      ],
    });
    expect(JSON.parse(one)).toEqual({ columns: [{ internal: "Title" }] });
  });

  it("never throws on garbage and skips broken entries", () => {
    expect(parseLibraryConfig("not json")).toEqual(emptyLibraryConfig());
    expect(parseLibraryConfig("")).toEqual(emptyLibraryConfig());
    const cfg = parseLibraryConfig(
      JSON.stringify({ columns: [{ label: "no internal" }, { internal: "Ok" }], statusColors: { X: 7, Y: "good" } })
    );
    expect(cfg.columns.map((c) => c.internal)).toEqual(["Ok"]);
    expect(cfg.statusColors).toEqual({ Y: "good" });
  });
});

describe("app docs config", () => {
  it("round-trips and trims the site URL's trailing slash", () => {
    const raw = serializeAppDocsConfig({
      siteUrl: "https://x.sharepoint.com/sites/Dev",
      termGroupId: "g1",
      termGroupName: "DMS",
      orgSetId: "s1",
      orgSetName: "Organisation",
      controllersGroupId: "",
      controllersGroupName: "",
      ownersGroupId: "g-owners",
      ownersGroupName: "Document Owners & Approvers",
      editorsGroupId: "g-editors",
      editorsGroupName: "Temporary Document Editors",
      spEditorsGroup: "DMSDocumentEditors",
      stagingLibrary: "DMS-Upload",
      sites: {},
    defaultOrgFilter: {},
    orgRenames: [],
    termBindings: {},
    retiredTerms: {},
    sharedViewsJson: "",
    reviewLevels: [],
    orgSetCompanyLevel: false,
    termWritesOwed: {},
    processSetId: "",
    processSetName: "",
    });
    expect(parseAppDocsConfig(raw).siteUrl).toBe("https://x.sharepoint.com/sites/Dev");
    // the 5G groups round-trip beside the controllers group
    expect(parseAppDocsConfig(raw).ownersGroupName).toBe("Document Owners & Approvers");
    expect(parseAppDocsConfig(raw).editorsGroupId).toBe("g-editors");
    expect(parseAppDocsConfig('{"siteUrl":"https://x/sites/Dev/"}').siteUrl).toBe(
      "https://x/sites/Dev"
    );
  });
});

describe("SharePoint response mapping", () => {
  it("maps lists to libraries, skipping id-less rows", () => {
    const libs = librariesFromLists({
      value: [
        { Id: "abc", Title: "Documents", ItemCount: 12 },
        { Title: "No id" },
        { Id: "def", Title: "Records" },
      ],
    });
    expect(libs).toEqual([
      { id: "abc", title: "Documents", itemCount: 12 },
      { id: "def", title: "Records", itemCount: 0 },
    ]);
    expect(librariesFromLists(null)).toEqual([]);
  });

  it("maps fields, dropping hidden/system/underscore names", () => {
    const fields = fieldsFromResponse({
      value: [
        { InternalName: "Title", Title: "Name", TypeAsString: "Text" },
        { InternalName: "_Hidden", Title: "x", TypeAsString: "Text" },
        { InternalName: "ContentType", Title: "CT", TypeAsString: "Computed" },
        { InternalName: "Ghost", Title: "g", TypeAsString: "Text", Hidden: true },
        {
          InternalName: "DMSStatus",
          Title: "Status",
          TypeAsString: "Choice",
          Choices: { results: ["Draft", "Current"] },
        },
      ],
    });
    expect(fields.map((f) => f.internal)).toEqual(["Title", "DMSStatus"]);
    expect(fields[1].choices).toEqual(["Draft", "Current"]);
  });

  it("detects managed-metadata columns and their term set automatically", () => {
    // so a maker never declares "this one is managed metadata" — and the
    // colour mapping can read the term set's own values
    const [direct, viaXml, plain] = fieldsFromResponse({
      value: [
        {
          InternalName: "DMSOrgUnit",
          Title: "Organisation unit",
          TypeAsString: "TaxonomyFieldType",
          TermSetId: "11111111-2222-3333-4444-555555555555",
        },
        {
          InternalName: "DMSTags",
          Title: "Tags",
          TypeAsString: "TaxonomyFieldTypeMulti",
          // some responses report the set only inside the schema
          TermSetId: "00000000-0000-0000-0000-000000000000",
          SchemaXml:
            '<Field><Customization><ArrayOfProperty><Property><Name>TermSetId</Name>' +
            "<Value>aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee</Value></Property>" +
            "</ArrayOfProperty></Customization></Field>",
        },
        { InternalName: "Title", Title: "Name", TypeAsString: "Text" },
      ],
    });
    expect(direct.isTaxonomy).toBe(true);
    expect(direct.termSetId).toBe("11111111-2222-3333-4444-555555555555");
    expect(viaXml.isTaxonomy).toBe(true);
    expect(viaXml.termSetId).toBe("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    expect(plain.isTaxonomy).toBe(false);
    expect(plain.termSetId).toBe("");
  });

  it("merges stored config over live fields — stored wins, new appends, vanished drops", () => {
    const merged = mergeColumns(
      [
        { internal: "DMSStatus", label: "Status!", available: true, inDefault: true, role: "status", termSetId: "" },
        { internal: "Vanished", label: "", available: true, inDefault: false, role: "", termSetId: "" },
      ],
      [
        { internal: "Title", title: "Name", type: "Text", choices: [], isTaxonomy: false, termSetId: "" , required: false },
        { internal: "DMSStatus", title: "Status", type: "Choice", choices: [], isTaxonomy: false, termSetId: "" , required: false },
      ]
    );
    expect(merged.map((c) => c.internal)).toEqual(["DMSStatus", "Title"]);
    expect(merged[0].label).toBe("Status!");
    expect(merged[1]).toEqual({
      internal: "Title",
      label: "",
      available: true,
      inDefault: false,
      role: "",
      termSetId: "",
    });
  });

  it("the live schema stamps termSetId; a blind live read keeps the stored one", () => {
    const merged = mergeColumns(
      [
        { internal: "DMSOrgUnit", label: "", available: true, inDefault: false, role: "orgUnit", termSetId: "old-set" },
        { internal: "DMSTags", label: "", available: true, inDefault: false, role: "tags", termSetId: "kept-set" },
      ],
      [
        { internal: "DMSOrgUnit", title: "Org", type: "TaxonomyFieldType", choices: [], isTaxonomy: true, termSetId: "new-set" , required: false },
        { internal: "DMSTags", title: "Tags", type: "TaxonomyFieldTypeMulti", choices: [], isTaxonomy: true, termSetId: "" , required: false },
      ]
    );
    expect(merged[0].termSetId).toBe("new-set");
    expect(merged[1].termSetId).toBe("kept-set");
  });
});

describe("role suggestion + register defaults (Phase 3a)", () => {
  const col = (internal: string, role = "", inDefault = false) => ({
    internal,
    label: "",
    available: true,
    inDefault,
    role,
    termSetId: "",
  });

  it("fills unset roles from the spec's DMS* names, never overwriting", () => {
    const out = suggestRoles([
      col("DMSStatus"),
      col("DMSOwner", "approvers"), // hand-set: stays
      col("SomethingElse"),
    ]);
    expect(out.map((c) => c.role)).toEqual(["status", "approvers", ""]);
  });

  it("seeds the register view per type when nothing is ticked", () => {
    const cfg = {
      ...emptyLibraryConfig(),
      columns: [
        col("DMSDocumentType", "docType"),
        col("DMSOwner", "owner"),
        col("DMSStatus", "status"),
        col("DMSEffectiveDate", "effectiveDate"),
        col("DMSTags", "tags"),
      ],
    };
    const std = seedDefaultColumns(cfg, "standard");
    expect(std.columns.filter((c) => c.inDefault).map((c) => c.internal)).toEqual([
      "DMSDocumentType",
      "DMSOwner",
      "DMSStatus",
      "DMSEffectiveDate",
    ]);
    // working documents lean on the built-in Modified column instead
    const work = seedDefaultColumns(cfg, "working");
    expect(work.columns.filter((c) => c.inDefault).map((c) => c.internal)).toEqual([
      "DMSDocumentType",
      "DMSOwner",
      "DMSStatus",
    ]);
  });

  it("never touches a config someone has ticked", () => {
    const cfg = {
      ...emptyLibraryConfig(),
      columns: [col("DMSTags", "tags", true), col("DMSStatus", "status")],
    };
    expect(seedDefaultColumns(cfg, "standard")).toBe(cfg);
  });
});

describe("org drift", () => {
  const APP = [
    { site: "Bell Bay", departments: [{ department: "Casting", areas: ["Line 1"] }] },
  ];

  it("flattens the org tree into paths", () => {
    expect(orgTreePaths(APP)).toEqual([
      ["Bell Bay"],
      ["Bell Bay", "Casting"],
      ["Bell Bay", "Casting", "Line 1"],
    ]);
  });

  it("matches case-insensitively and reports both directions", () => {
    const report = orgDrift(orgTreePaths(APP), [
      ["bell bay"],
      ["Bell Bay", "casting"],
      ["Bell Bay", "Maintenance"],
    ]);
    expect(report.matched).toBe(2);
    expect(report.onlyApp).toEqual([["Bell Bay", "Casting", "Line 1"]]);
    expect(report.onlyTerms).toEqual([["Bell Bay", "Maintenance"]]);
  });

  it("skips leading term levels for a company-rooted set", () => {
    const report = orgDrift(
      orgTreePaths(APP),
      [
        ["PacOps", "Bell Bay"],
        ["PacOps", "Bell Bay", "Casting"],
        ["PacOps", "Bell Bay", "Casting", "Line 1"],
      ],
      1
    );
    expect(report.matched).toBe(3);
    expect(report.onlyApp).toEqual([]);
    expect(report.onlyTerms).toEqual([]);
  });
});

describe("hasOutsideApprovers (does an endorsement round exist?)", () => {
  const P = (emails: string[], names: string[]) => ({ emails, names });

  it("a sole owner-approver is not an outside approver", () => {
    expect(
      hasOutsideApprovers(P(["ben@x.com"], ["Ben Pechey"]), P(["ben@x.com"], ["Ben Pechey"]))
    ).toBe(false);
  });

  it("REGRESSION: falls back to names when the owner's email did not arrive", () => {
    // the shape that inserted an approval step nobody asked for and
    // cost the document its major version (Ben, 2026-08-08): approvers
    // carried emails, the owner column carried only display text, and
    // an email never equals a name
    expect(
      hasOutsideApprovers(P([], ["Ben Pechey"]), P(["ben@x.com"], ["Ben Pechey"]))
    ).toBe(false);
    // …and the mirror image
    expect(
      hasOutsideApprovers(P(["ben@x.com"], ["Ben Pechey"]), P([], ["Ben Pechey"]))
    ).toBe(false);
  });

  it("still finds a genuine outside approver, by email or by name", () => {
    expect(
      hasOutsideApprovers(P(["ben@x.com"], ["Ben"]), P(["olive@x.com"], ["Olive"]))
    ).toBe(true);
    expect(hasOutsideApprovers(P([], ["Ben Pechey"]), P([], ["Olive Green"]))).toBe(true);
    // one of several approvers is outside — the round is needed
    expect(
      hasOutsideApprovers(
        P(["ben@x.com"], ["Ben"]),
        P(["ben@x.com", "olive@x.com"], ["Ben", "Olive"])
      )
    ).toBe(true);
  });

  it("no approvers named at all means no round", () => {
    expect(hasOutsideApprovers(P(["ben@x.com"], ["Ben"]), P([], []))).toBe(false);
  });

  it("ignores case and stray spacing on both sides", () => {
    expect(
      hasOutsideApprovers(P([], [" Ben Pechey "]), P([], ["ben pechey"]))
    ).toBe(false);
    expect(
      hasOutsideApprovers(P(["BEN@x.com"], ["Ben"]), P(["ben@X.com"], ["Ben"]))
    ).toBe(false);
  });
});

// ---- document control health (the controllers' corpus report) -----------

describe("controlHealth", () => {
  const ALL: ControlRoles = {
    owner: true,
    status: true,
    org: true,
    docType: true,
    documentId: true,
    review: true,
    links: true,
    regulator: true,
  };
  const NOW = Date.parse("2026-08-08T00:00:00Z");
  const doc = (over: Partial<ControlDoc> = {}): ControlDoc => ({
    listId: "l1",
    itemId: 1,
    name: "SOP.pdf",
    libName: "Standards",
    people: [],
    controlled: true,
    owner: "Ben Pechey",
    stage: "approved",
    org: "Bell Bay",
    docType: "Procedure",
    documentId: "STD-1",
    reviewIso: "2027-01-01T00:00:00Z",
    checkedOutTo: "",
    uniqueId: "",
    links: [],
    regulatorApproved: false,
    ...over,
  });
  const keys = (r: { issues: { key: string }[] }) => r.issues.map((i) => i.key);

  // issue review 2026-12-17, issue 13: a site that does not number its
  // documents had "No document ID" against all 2,000 of them
  it("a column no document uses is one line, not a finding against every document", () => {
    const none = [doc({ documentId: "" }), doc({ itemId: 2, documentId: " " }), doc({ itemId: 3, documentId: "" })];
    const r = controlHealth(none, ALL, NOW);
    expect(keys(r)).not.toContain("noDocumentId");
    expect(r.skipped).toEqual(["Document ID — no document has one, so its check is not shown."]);
    // the same for a site that sets no document types
    const untyped = controlHealth([doc({ docType: "" }), doc({ itemId: 2, docType: "" })], ALL, NOW);
    expect(keys(untyped)).not.toContain("noDocType");
    expect(untyped.skipped).toEqual(["Document type — no document has one, so its check is not shown."]);
  });
  it("a site that does number its documents still sees the ones without", () => {
    const r = controlHealth([doc(), doc({ itemId: 2, documentId: "" }), doc({ itemId: 3, documentId: "" })], ALL, NOW);
    const hit = r.issues.find((i) => i.key === "noDocumentId");
    expect(hit?.docs.map((d) => d.itemId)).toEqual([2, 3]);
    expect(hit?.level).toBe("info");
    expect(r.skipped).toEqual([]);
  });
  it("only a 'no value' finding is treated so: a fault on every document is still reported", () => {
    const r = controlHealth([doc({ reviewIso: "", reviewText: "next spring" }), doc({ itemId: 2, reviewIso: "", reviewText: "soon" })], ALL, NOW);
    expect(keys(r)).toContain("reviewUnreadable");
  });

  it("reports nothing for a healthy corpus", () => {
    const r = controlHealth([doc(), doc({ itemId: 2 })], ALL, NOW);
    expect(r.issues).toEqual([]);
    expect(r.scanned).toBe(2);
    expect(r.clean).toBe(2);
    expect(r.skipped).toEqual([]);
  });

  it("catches the control-breaking gaps", () => {
    const r = controlHealth(
      [
        doc({ itemId: 1, owner: "  " }),
        doc({ itemId: 2, stage: "" }),
        doc({ itemId: 3, org: "" }),
      ],
      ALL,
      NOW
    );
    expect(keys(r)).toEqual(expect.arrayContaining(["noOwner", "noStatus", "untagged"]));
    expect(r.clean).toBe(0);
    // every warn issue names the documents it is about
    for (const i of r.issues) expect(i.docs.length).toBeGreaterThan(0);
  });

  it("judges reviews only for approved documents, and separates late from absent", () => {
    const r = controlHealth(
      [
        doc({ itemId: 1, reviewIso: "2026-08-01T00:00:00Z" }), // overdue
        doc({ itemId: 2, reviewIso: "" }), // missing
        doc({ itemId: 3, stage: "draft", reviewIso: "" }), // a draft owes nothing
      ],
      ALL,
      NOW
    );
    const overdue = r.issues.find((i) => i.key === "reviewOverdue");
    const missing = r.issues.find((i) => i.key === "reviewMissing");
    expect(overdue?.docs.map((d) => d.itemId)).toEqual([1]);
    expect(missing?.docs.map((d) => d.itemId)).toEqual([2]);
  });

  it("counts a document once however many issues it has", () => {
    const r = controlHealth(
      [doc({ itemId: 1, owner: "", org: "", stage: "" }), doc({ itemId: 2 })],
      ALL,
      NOW
    );
    expect(r.scanned).toBe(2);
    expect(r.clean).toBe(1);
  });

  it("SKIPS a check whose role is unmapped rather than passing it silently", () => {
    const r = controlHealth(
      [doc({ owner: "", documentId: "" })],
      { ...ALL, owner: false, documentId: false },
      NOW
    );
    expect(keys(r)).not.toContain("noOwner");
    expect(keys(r)).not.toContain("noDocumentId");
    expect(r.skipped.join(" ")).toContain("Owner is not mapped");
    // an unrunnable check must not read as a clean document either way —
    // the skip line is the honest answer
    expect(r.skipped.length).toBe(1);
  });

  it("exempts uncontrolled documents from the lifecycle checks, not the rest", () => {
    // a working draft owes no approval status and no review date; it
    // still owes an owner and a place in the organisation
    const r = controlHealth(
      [
        doc({ itemId: 1, controlled: false, stage: "", reviewIso: "", owner: "", org: "" }),
        doc({ itemId: 2, stage: "" }), // a controlled document with no status IS a finding
      ],
      ALL,
      NOW
    );
    const noStatus = r.issues.find((i) => i.key === "noStatus");
    expect(noStatus?.docs.map((d) => d.itemId)).toEqual([2]);
    expect(keys(r)).not.toContain("reviewMissing");
    expect(r.issues.find((i) => i.key === "noOwner")?.docs.map((d) => d.itemId)).toEqual([1]);
    expect(r.issues.find((i) => i.key === "untagged")?.docs.map((d) => d.itemId)).toEqual([1]);
  });

  it("does not nag about the lifecycle when nothing controlled is in scope", () => {
    const r = controlHealth(
      [doc({ controlled: false, stage: "", reviewIso: "" })],
      { ...ALL, status: false, review: false },
      NOW
    );
    expect(r.skipped).toEqual([]); // no controlled documents = nothing skipped
    expect(keys(r)).not.toContain("noStatus");
  });

  it("sorts warnings ahead of information, biggest pile first", () => {
    const r = controlHealth(
      [
        doc({ itemId: 1, org: "", checkedOutTo: "Marketing" }),
        doc({ itemId: 2, org: "", checkedOutTo: "Marketing" }),
        doc({ itemId: 3, checkedOutTo: "Marketing" }),
      ],
      ALL,
      NOW
    );
    expect(keys(r)[0]).toBe("untagged");
    expect(keys(r)[keys(r).length - 1]).toBe("inRevision");
  });

  it("tallies overdue reviews by owner, busiest first", () => {
    expect(
      tallyByOwner([
        doc({ owner: "Ben Pechey" }),
        doc({ owner: "Ben Pechey" }),
        doc({ owner: "Olive Green; Someone Else" }),
        doc({ owner: "" }),
      ])
    ).toEqual([
      { owner: "Ben Pechey", count: 2 },
      { owner: "(nobody named)", count: 1 },
      { owner: "Olive Green", count: 1 },
    ]);
  });
});

// ---- org → term set push sync (5F) --------------------------------------

describe("org sync plan", () => {
  const APP = [
    { site: "Bell Bay", departments: [{ department: "Casting", areas: ["Line 1"] }] },
  ];
  const term = (id: string, ...labels: string[]) => ({ id, labels });

  it("renames exactly from the journal and by binding, where labels alone would guess", () => {
    // two siblings renamed at once: no inference possible
    const app = [{ site: "Bell Bay", departments: [{ department: "Casthouse", areas: [] }, { department: "Anode Plant", areas: [] }] }];
    const terms = [term("a", "Bell Bay"), term("b", "Bell Bay", "Casting"), term("c", "Bell Bay", "Anodes")];
    const blind = orgSyncPlan(orgTreePaths(app), terms);
    expect(blind.renames).toEqual([]);
    expect(blind.creates.length).toBe(2);
    const journaled = orgSyncPlan(orgTreePaths(app), terms, 0, {
      renames: [{ from: ["Bell Bay", "Casting"], to: ["Bell Bay", "Casthouse"] }, { from: ["Bell Bay", "Anodes"], to: ["Bell Bay", "Anode Plant"] }],
    });
    expect(journaled.renames.map((r) => [r.id, r.to[1]])).toEqual([["b", "Casthouse"], ["c", "Anode Plant"]]);
    expect(journaled.creates).toEqual([]);
    expect(journaled.orphans).toEqual([]);
    // a binding: the node knows its term; the label differs → rename, and
    // the children re-key under the new label
    const bound = orgSyncPlan(orgTreePaths([{ site: "Bell Bay", departments: [{ department: "Casthouse", areas: ["Line 1"] }] }]), [term("a", "Bell Bay"), term("b", "Bell Bay", "Casting"), term("d", "Bell Bay", "Casting", "Line 1")], 0, {
      bindings: { "bell bay¦casthouse": "b" },
    });
    expect(bound.renames).toEqual([{ id: "b", from: ["Bell Bay", "Casting"], to: ["Bell Bay", "Casthouse"] }]);
    expect(bound.creates).toEqual([]);
    expect(bound.matches.map((m) => m.id).sort()).toEqual(["a", "d"]);
  });

  it("is empty when the trees agree (idempotent by construction)", () => {
    const plan = orgSyncPlan(orgTreePaths(APP), [
      term("a", "bell bay"),
      term("b", "Bell Bay", "casting"),
      term("c", "Bell Bay", "Casting", "Line 1"),
    ]);
    expect(plan.matched).toBe(3);
    expect(plan.creates).toEqual([]);
    expect(plan.renames).toEqual([]);
    expect(plan.orphans).toEqual([]);
    expect(plan.error).toBe("");
  });

  it("orders creates parent-first for a missing branch", () => {
    const plan = orgSyncPlan(orgTreePaths(APP), [term("a", "Bell Bay")]);
    expect(plan.creates).toEqual([
      ["Bell Bay", "Casting"],
      ["Bell Bay", "Casting", "Line 1"],
    ]);
    expect(plan.renames).toEqual([]);
  });

  it("pairs a lone unmatched sibling as an in-place rename, descendants follow", () => {
    const plan = orgSyncPlan(orgTreePaths(APP), [
      term("a", "Bell Bay"),
      term("b", "Bell Bay", "Machining"),
      term("c", "Bell Bay", "Machining", "Line 1"),
    ]);
    expect(plan.renames).toEqual([
      { id: "b", from: ["Bell Bay", "Machining"], to: ["Bell Bay", "Casting"] },
    ]);
    // the renamed department's child matches under the NEW label; the
    // rename itself is listed as a rename, not double-counted as a match
    expect(plan.creates).toEqual([]);
    expect(plan.orphans).toEqual([]);
    expect(plan.matched).toBe(2);
  });

  it("refuses to guess when two siblings are unmatched on both sides", () => {
    const app = [
      {
        site: "Bell Bay",
        departments: [
          { department: "Casting", areas: [] },
          { department: "Rolling", areas: [] },
        ],
      },
    ];
    const plan = orgSyncPlan(orgTreePaths(app), [
      term("a", "Bell Bay"),
      term("b", "Bell Bay", "Machining"),
      term("c", "Bell Bay", "Finishing"),
    ]);
    expect(plan.renames).toEqual([]);
    expect(plan.creates).toEqual([
      ["Bell Bay", "Casting"],
      ["Bell Bay", "Rolling"],
    ]);
    expect(plan.orphans.map((p) => p.join("/"))).toEqual([
      "Bell Bay/Machining",
      "Bell Bay/Finishing",
    ]);
  });

  it("syncs under the single company root when the offset is on", () => {
    const plan = orgSyncPlan(
      orgTreePaths(APP),
      [term("root", "PacOps"), term("a", "PacOps", "Bell Bay")],
      1
    );
    expect(plan.matched).toBe(1);
    expect(plan.creates).toEqual([
      ["Bell Bay", "Casting"],
      ["Bell Bay", "Casting", "Line 1"],
    ]);
  });

  it("refuses the company offset when the set has several top-level terms", () => {
    const plan = orgSyncPlan(
      orgTreePaths(APP),
      [term("r1", "PacOps"), term("r2", "Archive")],
      1
    );
    expect(plan.error).toContain("exactly one top-level term");
    expect(plan.creates).toEqual([]);
  });
});

// ---- settings consolidation, C0 ----------------------------------------
// The dictionary is what makes a column mean the same thing in every
// library. The migration into it is SILENT (Ben, 2026-08-02), so these
// tests carry the weight the Adopt step would otherwise have carried:
// same inputs → same answer, and nothing lost without a record.

const dictCol = (
  internal: string,
  role = "",
  label = "",
  extra: Partial<{ available: boolean; inDefault: boolean; termSetId: string }> = {}
) => ({
  internal,
  label,
  role,
  available: extra.available ?? true,
  inDefault: extra.inDefault ?? false,
  termSetId: extra.termSetId ?? "",
});

const dictLib = (columns: ReturnType<typeof dictCol>[], statusColors: Record<string, string> = {}) => ({
  config: { title: "", columns, statusColors, renditionPath: "" },
});

describe("site column dictionary", () => {
  it("unions every library's columns, majority winning on role and label", async () => {
    const { buildSiteDictionary } = await import("../docs/model");
    const { dictionary, conflicts } = buildSiteDictionary([
      dictLib([dictCol("DMSStatus", "status", "Status"), dictCol("DMSOwner", "owner", "Owner")]),
      dictLib([dictCol("DMSStatus", "status", "Status"), dictCol("DMSOwner", "", "")]),
      dictLib([dictCol("DMSStatus", "status", "Approval"), dictCol("DMSType", "docType", "Type")]),
    ]);
    const byName = new Map(dictionary.columns.map((c) => [c.internal, c]));
    // two libraries said "Status", one said "Approval" — majority wins
    expect(byName.get("DMSStatus")?.label).toBe("Status");
    // a role only one library mapped still lands in the dictionary: the
    // others simply had not been configured, which is the whole problem
    expect(byName.get("DMSOwner")?.role).toBe("owner");
    // a column only one library carries is still site-wide
    expect(byName.get("DMSType")?.role).toBe("docType");
    // the disagreement is RECORDED, not silently dropped
    const c = conflicts.find((x) => x.internal === "DMSStatus" && x.field === "label");
    expect(c?.chosen).toBe("Status");
    expect(c?.values).toEqual([
      { value: "Status", count: 2 },
      { value: "Approval", count: 1 },
    ]);
  });

  it("resolves ties the same way every time", async () => {
    const { buildSiteDictionary } = await import("../docs/model");
    const run = () =>
      buildSiteDictionary([
        dictLib([dictCol("X", "", "Zebra")]),
        dictLib([dictCol("X", "", "Alpha")]),
      ]).dictionary.columns[0].label;
    // one vote each — alphabetically first, and stable across runs
    expect(run()).toBe("Alpha");
    expect(run()).toBe(run());
  });

  it("treats available as a floor, not a vote", async () => {
    const { buildSiteDictionary } = await import("../docs/model");
    const { dictionary } = buildSiteDictionary([
      dictLib([dictCol("X", "", "", { available: false })]),
      dictLib([dictCol("X", "", "", { available: false })]),
      dictLib([dictCol("X", "", "", { available: true })]),
    ]);
    // hiding a column is a per-library VIEW decision; one library
    // offering it means the site can offer it
    expect(dictionary.columns[0].available).toBe(true);
  });

  it("folds per-library status colours into one palette per term set", async () => {
    const { buildSiteDictionary, paletteEntryFor } = await import("../docs/model");
    const { dictionary } = buildSiteDictionary([
      dictLib([dictCol("DMSStatus", "status", "", { termSetId: "set-9" })], { Approved: "good" }),
      dictLib([dictCol("DMSStatus", "status", "", { termSetId: "set-9" })], { Draft: "neutral" }),
    ]);
    expect(paletteEntryFor(dictionary, "set-9", "DMSStatus", "Approved")?.color).toBe("good");
    expect(paletteEntryFor(dictionary, "set-9", "DMSStatus", "Draft")?.color).toBe("neutral");
    // a Choice status column has no term set — keyed by column instead
    const choice = buildSiteDictionary([
      dictLib([dictCol("Stage", "status")], { Live: "good" }),
    ]).dictionary;
    expect(paletteEntryFor(choice, "", "Stage", "Live")?.color).toBe("good");
    expect(paletteEntryFor(choice, "", "Stage", "Retired")).toBeNull();
  });

  it("projects the dictionary onto a library, leaving the view alone", async () => {
    const { buildSiteDictionary, resolveLibraryConfig } = await import("../docs/model");
    const { dictionary } = buildSiteDictionary([
      dictLib([dictCol("DMSStatus", "status", "Status", { termSetId: "set-9" })]),
    ]);
    const target = {
      title: "Records",
      renditionPath: "",
      statusColors: {},
      // this library never mapped the column and hid it
      columns: [dictCol("DMSStatus", "", "", { available: false, inDefault: true })],
    };
    const out = resolveLibraryConfig(target, dictionary);
    expect(out.columns[0].role).toBe("status");
    expect(out.columns[0].label).toBe("Status");
    expect(out.columns[0].available).toBe(true);
    expect(out.columns[0].termSetId).toBe("set-9");
    // inDefault is the one per-library decision and survives untouched
    expect(out.columns[0].inDefault).toBe(true);
    expect(out.title).toBe("Records");
  });

  it("keeps a column the dictionary has not heard of, and no-ops when empty", async () => {
    const { emptySiteDictionary, resolveLibraryConfig } = await import("../docs/model");
    const cfg = { title: "", renditionPath: "", statusColors: {}, columns: [dictCol("Odd", "tags", "Odd one")] };
    // an empty dictionary must change nothing (a fresh deployment)
    expect(resolveLibraryConfig(cfg, emptySiteDictionary())).toEqual(cfg);
    // and an unknown column is kept as-is rather than vanishing mid-upgrade
    const dict = { columns: [{ internal: "Other", label: "", role: "", available: true, termSetId: "", isDate: false, filterable: true, group: "" }], palettes: [], templates: {}, groups: [] };
    expect(resolveLibraryConfig(cfg, dict).columns[0].role).toBe("tags");
  });

  it("round-trips the dictionary through the app config, keyed per site", async () => {
    const { parseAppDocsConfig, serializeAppDocsConfig, emptyAppDocsConfig } = await import("../docs/model");
    const cfg = {
      ...emptyAppDocsConfig(),
      siteUrl: "https://x.sharepoint.com/sites/Dev",
      sites: {
        "https://x.sharepoint.com/sites/dev": {
          columns: [{ internal: "DMSStatus", label: "Status", role: "status", available: true, termSetId: "set-9", isDate: false, filterable: true, group: "" }],
          palettes: [{ setId: "set-9", setName: "Approval", entries: { Approved: { color: "good", glyph: "✓", label: "Approved" } } }],
          templates: { record: ["DMSStatus"] },
          groups: [],
        },
      },
    };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg));
    expect(back.sites["https://x.sharepoint.com/sites/dev"].columns[0].role).toBe("status");
    expect(back.sites["https://x.sharepoint.com/sites/dev"].palettes[0].entries.Approved.glyph).toBe("✓");
    // trailing slashes and casing must not fork a site's dictionary
    const messy = parseAppDocsConfig(
      JSON.stringify({ sites: { "https://X.sharepoint.com/sites/Dev/": { columns: [{ internal: "A" }] } } })
    );
    expect(Object.keys(messy.sites)).toEqual(["https://x.sharepoint.com/sites/dev"]);
  });
});

describe("dictionary ↔ live schema sync (C1)", () => {
  const spField = (internal: string, termSetId = "") => ({
    internal,
    title: internal.replace(/^DMS/, ""),
    type: termSetId === "" ? "Text" : "TaxonomyFieldType",
    choices: [] as string[],
    isTaxonomy: termSetId !== "",
    termSetId,
    required: false,
  });

  it("keeps chosen mappings, appends new columns, drops vanished ones", async () => {
    const { syncSiteDictionary } = await import("../docs/model");
    const stored = {
      columns: [
        { internal: "DMSStatus", label: "Status", role: "status", available: true, termSetId: "", isDate: false, filterable: true, group: "" },
        { internal: "Retired", label: "Gone", role: "tags", available: true, termSetId: "", isDate: false, filterable: true, group: "" },
      ],
      palettes: [],
      templates: {},
      groups: [],
    };
    const { dictionary, carriers } = syncSiteDictionary(stored, [
      { listId: "1", name: "Standards", fields: [spField("DMSStatus", "set-9"), spField("DMSOwner")] },
      { listId: "2", name: "Records", fields: [spField("DMSStatus", "set-9")] },
    ]);
    const names = dictionary.columns.map((c) => c.internal);
    // a hand-chosen mapping survives; a column no library carries goes
    expect(names).toEqual(["DMSStatus", "DMSOwner"]);
    expect(dictionary.columns[0].label).toBe("Status");
    // SharePoint is the record for the term set
    expect(dictionary.columns[0].termSetId).toBe("set-9");
    // a new column arrives with its role already suggested from the spec
    expect(dictionary.columns[1].role).toBe("owner");
    // and the settings table can say who actually carries what
    expect(carriers.get("DMSStatus")).toEqual(["Standards", "Records"]);
    expect(carriers.get("DMSOwner")).toEqual(["Standards"]);
    // the vanished column's mapping was somebody's work: shelved, not lost
    expect(dictionary.dormant?.map((c) => c.internal)).toEqual(["Retired"]);
  });

  // 2026-11-11 (Ben): a library dropped and later exposed again came
  // back unmapped — its columns had left the dictionary with their
  // labels, roles and groups
  const col = (internal: string, over: Record<string, unknown> = {}) => ({
    internal, label: "", role: "", available: true, termSetId: "", isDate: false, filterable: true, group: "", ...over,
  });
  const dictOf = (columns: ReturnType<typeof col>[], dormant?: ReturnType<typeof col>[]) => ({
    columns, palettes: [], templates: {}, groups: [], ...(dormant !== undefined ? { dormant } : {}),
  });

  it("shelves only a mapping somebody made", async () => {
    const { syncSiteDictionary, columnHasStanding } = await import("../docs/model");
    const { dictionary } = syncSiteDictionary(
      dictOf([
        col("DMSStatus", { role: "status" }), // carried
        col("Plain"), // nothing chosen: comes back identical by itself
        col("DMSOwner", { role: "owner" }), // only the SUGGESTED role
        col("Site", { label: "Site" }),
        col("Area", { group: "Where" }),
        col("Extra", { role: "tags" }), // a role someone chose
        col("Shown", { types: { standard: "default" } }),
        col("Offered", { types: { standard: "on" } }),
      ]),
      [{ listId: "1", name: "A", fields: [spField("DMSStatus")] }]
    );
    expect(dictionary.columns.map((c) => c.internal)).toEqual(["DMSStatus"]);
    expect(dictionary.dormant?.map((c) => c.internal)).toEqual(["Site", "Area", "Extra", "Shown"]);
    expect(columnHasStanding(col("Plain"))).toBe(false);
  });

  it("gives a re-exposed library its mappings back whole", async () => {
    const { syncSiteDictionary } = await import("../docs/model");
    const both = [
      { listId: "1", name: "A", fields: [spField("DMSStatus")] },
      { listId: "2", name: "B", fields: [spField("DMSStatus"), spField("Site", "set-2")] },
    ];
    const start = dictOf([
      col("DMSStatus", { label: "Status", role: "status" }),
      col("Site", { label: "Site / plant", role: "tags", group: "Where", types: { standard: "default" } }),
    ]);
    // B dropped
    const dropped = syncSiteDictionary(start, [both[0]]).dictionary;
    expect(dropped.columns.map((c) => c.internal)).toEqual(["DMSStatus"]);
    // …and exposed again
    const back = syncSiteDictionary(dropped, both).dictionary;
    expect(back.columns[1]).toMatchObject({
      internal: "Site", label: "Site / plant", role: "tags", group: "Where",
      types: { standard: "default" }, termSetId: "set-2",
    });
    expect(back.dormant).toBeUndefined();
  });

  it("leaves a role where it was put while its old holder sat on the shelf", async () => {
    const { syncSiteDictionary } = await import("../docs/model");
    const { dictionary } = syncSiteDictionary(
      dictOf([col("NewTags", { role: "tags" })], [col("OldTags", { label: "Tags", role: "tags" })]),
      [{ listId: "1", name: "A", fields: [spField("NewTags"), spField("OldTags")] }]
    );
    expect(dictionary.columns.map((c) => [c.internal, c.role])).toEqual([["NewTags", "tags"], ["OldTags", ""]]);
    expect(dictionary.columns[1].label).toBe("Tags");
  });

  it("shelves nothing on a partial read", async () => {
    const { syncSiteDictionary } = await import("../docs/model");
    const { dictionary } = syncSiteDictionary(
      dictOf([col("DMSStatus", { role: "status" }), col("Site", { label: "Site" }), col("Plain")]),
      [
        { listId: "1", name: "A", fields: [spField("DMSStatus"), spField("Fresh")] },
        { listId: "2", name: "B", fields: [] }, // the read failed
      ],
      { incomplete: true }
    );
    // stored columns stand in place; what WAS read still arrives
    expect(dictionary.columns.map((c) => c.internal)).toEqual(["DMSStatus", "Site", "Plain", "Fresh"]);
    expect(dictionary.dormant).toBeUndefined();
  });

  it("round-trips the shelf, and drops a shelved column that is listed again", async () => {
    const mk = (dormant: ReturnType<typeof col>[]) =>
      parseAppDocsConfig(
        serializeAppDocsConfig({
          ...parseAppDocsConfig(null),
          siteUrl: "https://x.sharepoint.com/sites/Dev",
          sites: { "https://x.sharepoint.com/sites/dev": dictOf([col("DMSStatus", { role: "status" })], dormant) },
        })
      );
    const kept = Object.values(mk([col("Site", { label: "Site / plant", group: "Where", types: { record: "default" } })]).sites)[0];
    expect(kept.dormant).toEqual([col("Site", { label: "Site / plant", group: "Where", types: { record: "default" } })]);
    const stale = Object.values(mk([col("DMSStatus", { label: "Old" })]).sites)[0];
    expect(stale.dormant).toBeUndefined();
    expect(stale.columns[0].label).toBe("");
  });

  it("brings a library's stored columns level with what it carries", async () => {
    const { refreshLibraryColumns, sameColumnSet } = await import("../docs/model");
    const dict = dictOf([
      col("DMSStatus", { label: "Status", role: "status", types: { standard: "default" } }),
      col("Site", { label: "Site / plant", types: { standard: "on" } }),
      col("Hidden", { label: "Not here", types: {} }),
    ]);
    const empty = { title: "", columns: [], statusColors: {}, renditionPath: "" };
    // a library saved with NO columns (ticked, then saved before its
    // columns had loaded) is rebuilt from the live read…
    const healed = refreshLibraryColumns(empty, "standard", [spField("DMSStatus"), spField("Site"), spField("Hidden")], dict);
    expect(healed.columns).toEqual([
      { internal: "DMSStatus", label: "Status", role: "status", available: true, inDefault: true, termSetId: "" },
      { internal: "Site", label: "Site / plant", role: "", available: true, inDefault: false, termSetId: "" },
      { internal: "Hidden", label: "Not here", role: "", available: false, inDefault: false, termSetId: "" },
    ]);
    expect(sameColumnSet(empty.columns, healed.columns)).toBe(false);
    // …a read that failed is no evidence: the stored list stands
    expect(refreshLibraryColumns(healed, "standard", [], dict)).toBe(healed);
    // …and a level library stays as it is, whatever the order
    const again = refreshLibraryColumns(healed, "standard", [spField("Site"), spField("Hidden"), spField("DMSStatus")], dict);
    expect(sameColumnSet(again.columns, healed.columns)).toBe(true);
  });

  it("labels the pane from the dictionary before the library", async () => {
    const { paneLabels } = await import("../docs/model");
    expect(
      paneLabels(
        [{ internal: "Site", label: "Stale" }, { internal: "Local", label: "Only here" }, { internal: "Bare", label: "" }],
        { columns: [{ internal: "Site", label: "Site / plant" }, { internal: "DMSStatus", label: "Status" }, { internal: "Raw", label: "" }] }
      )
    ).toEqual({ Site: "Site / plant", Local: "Only here", DMSStatus: "Status" });
  });

  it("keeps a stored term set when the live read cannot see one", async () => {
    const { syncSiteDictionary } = await import("../docs/model");
    const { dictionary } = syncSiteDictionary(
      { columns: [{ internal: "DMSTags", label: "", role: "tags", available: true, termSetId: "kept", isDate: false, filterable: true, group: "" }], palettes: [], templates: {}, groups: [] },
      [{ listId: "1", name: "L", fields: [spField("DMSTags")] }]
    );
    expect(dictionary.columns[0].termSetId).toBe("kept");
  });
});

describe("term set palettes (C2)", () => {
  const pal = (entries: Record<string, { color: string; glyph: string; label: string }>) => ({
    setId: "set-9",
    setName: "",
    entries,
  });

  it("re-keys migrated label colours onto term GUIDs, keeping unknowns", async () => {
    const { rekeyPaletteToTerms } = await import("../docs/model");
    const out = rekeyPaletteToTerms(
      pal({
        Approved: { color: "good", glyph: "", label: "Approved" },
        Retired: { color: "neutral", glyph: "", label: "Retired" },
      }),
      [{ id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", label: "Approved" }]
    );
    // the term that exists moves onto its GUID...
    expect(out.entries["aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"].color).toBe("good");
    expect(out.entries.Approved).toBeUndefined();
    // ...and one with no matching term is KEPT, not guessed away: it may
    // belong to a value the column no longer offers, which Health reports
    expect(out.entries.Retired.color).toBe("neutral");
  });

  it("keeps a colour when the term is renamed — the point of GUID keys", async () => {
    const { paletteEntryFor } = await import("../docs/model");
    const dict = {
      columns: [],
      palettes: [pal({ "term-1": { color: "good", glyph: "✓", label: "Approved" } })],
      templates: {},
      groups: [],
    };
    // the register now paints the NEW label; the live term store maps it
    // back to the id the palette already holds
    const renamed = new Map([["issued", "term-1"]]);
    expect(paletteEntryFor(dict, "set-9", "DMSStatus", "Issued", renamed)?.color).toBe("good");
    // and with no map yet, the label stored beside the entry still matches
    expect(paletteEntryFor(dict, "set-9", "DMSStatus", "Approved")?.glyph).toBe("✓");
    // an unknown value stays uncoloured rather than borrowing one
    expect(paletteEntryFor(dict, "set-9", "DMSStatus", "Nonsense")).toBeNull();
  });

  it("groups columns sharing a term set into one palette", async () => {
    const { colourableSets } = await import("../docs/model");
    const sets = colourableSets({
      templates: {},
      groups: [],
      columns: [
        { internal: "DMSStatus", label: "", role: "status", available: true, termSetId: "set-9", isDate: false, filterable: true, group: "" },
        { internal: "DMSDocumentStatus", label: "", role: "", available: true, termSetId: "set-9", isDate: false, filterable: true, group: "" },
        { internal: "DMSImportance", label: "", role: "importance", available: true, termSetId: "set-3", isDate: false, filterable: true, group: "" },
        { internal: "Hidden", label: "", role: "", available: false, termSetId: "set-4", isDate: false, filterable: true, group: "" },
        { internal: "PlainText", label: "", role: "", available: true, termSetId: "", isDate: false, filterable: true, group: "" },
      ],
      palettes: [],
    });
    // two columns, one set, ONE palette — the whole point
    expect(sets.map((s) => s.key)).toEqual(["set-9", "set-3"]);
    expect(sets[0].columns.map((c) => c.internal)).toEqual(["DMSStatus", "DMSDocumentStatus"]);
    // an unavailable column brings nothing to colour, nor does plain text
    expect(sets.some((s) => s.key === "set-4")).toBe(false);
  });
});

describe("configuration health (C4)", () => {
  const sc = (internal: string, role = "", termSetId = "") => ({
    internal,
    label: "",
    role,
    available: true,
    termSetId,
    isDate: false,
    filterable: true,
    group: "",
  });
  const base = {
    conflicts: [],
    carriers: new Map<string, string[]>(),
    libraries: [] as { name: string; columns: ReturnType<typeof dictCol>[] }[],
    choicesBy: new Map<string, string[]>(),
  };

  it("catches a role mapped twice and key roles not mapped at all", async () => {
    const { dictionaryHealth } = await import("../docs/model");
    const found = dictionaryHealth({
      ...base,
      dict: { columns: [sc("A", "status"), sc("B", "status"), sc("C", "owner")], palettes: [], templates: {}, groups: [] },
    });
    const dup = found.find((f) => f.title.includes("mapped to 2 columns"));
    expect(dup?.level).toBe("warn");
    expect(dup?.detail).toContain("A, B");
    // owner IS mapped, so only document type is reported missing
    expect(found.some((f) => f.title.includes("No column is mapped as Document type"))).toBe(true);
    expect(found.some((f) => f.title.includes("No column is mapped as Owner"))).toBe(false);
  });

  it("names the libraries a meaningful column is missing from", async () => {
    const { dictionaryHealth } = await import("../docs/model");
    const found = dictionaryHealth({
      ...base,
      dict: { columns: [sc("DMSOwner", "owner"), sc("Noise")], palettes: [], templates: {}, groups: [] },
      carriers: new Map([
        ["DMSOwner", ["Standards"]],
        ["Noise", ["Standards"]],
      ]),
      libraries: [
        { name: "Standards", columns: [dictCol("DMSOwner", "", "", { inDefault: true })] },
        { name: "Records", columns: [dictCol("Other", "", "", { inDefault: true })] },
      ],
    });
    const gap = found.find((f) => f.title.startsWith("DMSOwner is missing"));
    expect(gap?.detail).toContain("Records");
    // a column with no role is not worth reporting on
    expect(found.some((f) => f.title.startsWith("Noise"))).toBe(false);
  });

  it("reports colours for values a choice column dropped, and un-rekeyed palettes", async () => {
    const { dictionaryHealth } = await import("../docs/model");
    const found = dictionaryHealth({
      ...base,
      dict: {
        templates: {},
        groups: [],
        columns: [sc("Stage", "status")],
        palettes: [
          {
            setId: "choice:Stage",
            setName: "",
            entries: {
              Live: { color: "good", glyph: "", label: "Live" },
              Retired: { color: "neutral", glyph: "", label: "Retired" },
            },
          },
          {
            setId: "set-9",
            setName: "",
            entries: { Approved: { color: "good", glyph: "", label: "Approved" } },
          },
        ],
      },
      choicesBy: new Map([["Stage", ["Live"]]]),
    });
    expect(found.some((f) => f.level === "warn" && f.title.includes("no longer offers"))).toBe(true);
    // a taxonomy palette still keyed by label is worth a nudge, not a warning
    const label = found.find((f) => f.title.includes("still keyed by label"));
    expect(label?.level).toBe("info");
  });

  it("says nothing when the libraries agree", async () => {
    const { dictionaryHealth } = await import("../docs/model");
    expect(
      dictionaryHealth({
        ...base,
        dict: {
          columns: [sc("A", "status"), sc("B", "owner"), sc("C", "docType")],
          palettes: [],
          templates: {},
          groups: [],
        },
        carriers: new Map([
          ["A", ["One"]],
          ["B", ["One"]],
          ["C", ["One"]],
        ]),
        libraries: [{ name: "One", columns: [dictCol("A", "", "", { inDefault: true })] }],
      })
    ).toEqual([]);
  });
});

describe("taxonomy values against their term set (2026-08-03)", () => {
  const LABELS = ["Pacific", "Bell Bay", "Casting", "Maintenance"];
  const probe = (samples: string[], extra: Record<string, unknown> = {}) => ({
    samples,
    labels: LABELS,
    ...extra,
  });

  it("says nothing when the values are terms — even if only some rows are tagged", async () => {
    const { taxProbeFinding } = await import("../docs/model");
    expect(taxProbeFinding("DMSOrg", probe(["Casting", "Bell Bay; Casting"]))).toBeNull();
    // a value nobody recognises alongside one we do is somebody's typo,
    // not a broken column
    expect(taxProbeFinding("DMSOrg", probe(["Casting", "Whatever"]))).toBeNull();
  });

  it("names the display-value setting when every value is a full path", async () => {
    const { taxProbeFinding } = await import("../docs/model");
    // the production failure: folders dead, nothing in the UI to say why
    const f = taxProbeFinding("DMSOrg", probe(["Pacific:Bell Bay:Casting", "Pacific:Boyne"]));
    expect(f?.level).toBe("warn");
    expect(f?.title).toContain("whole term path");
    expect(f?.detail).toContain("Pacific:Bell Bay:Casting");
    expect(f?.detail).toContain("Display term label in the field");
    // the internal name is what the admin looks for in Site columns,
    // even when a display override is set
    expect(taxProbeFinding("DMSOrg", probe(["Pacific | Casting"]), "Organisation")?.detail).toContain(
      "DMSOrg"
    );
  });

  it("distinguishes the wrong term set from a path", async () => {
    const { taxProbeFinding } = await import("../docs/model");
    const f = taxProbeFinding("DMSOrg", probe(["Vessel 4", "Vessel 7"]));
    expect(f?.title).toContain("no value matches");
    expect(f?.detail).toContain("wrong term set");
  });

  it("holds its tongue when it cannot know", async () => {
    const { taxProbeFinding } = await import("../docs/model");
    // nothing tagged yet
    expect(taxProbeFinding("DMSOrg", probe([]))).toBeNull();
    expect(taxProbeFinding("DMSOrg", probe(["", " ; "]))).toBeNull();
    // no term set read — nothing to compare against
    expect(taxProbeFinding("DMSOrg", { samples: ["Casting"], labels: [] })).toBeNull();
    // a truncated walk cannot prove a value is unknown, but a path still
    // looks like a path
    expect(taxProbeFinding("DMSOrg", probe(["Vessel 4"], { partial: true }))).toBeNull();
    expect(
      taxProbeFinding("DMSOrg", probe(["Pacific:Casting"], { partial: true }))?.title
    ).toContain("whole term path");
  });

  it("puts the finding first, ahead of the drift reports", async () => {
    const { dictionaryHealth } = await import("../docs/model");
    const col = {
      internal: "DMSOrg",
      label: "",
      role: "orgUnit",
      available: true,
      termSetId: "set-1",
      isDate: false,
      filterable: true,
      group: "",
    };
    const found = dictionaryHealth({
      conflicts: [],
      carriers: new Map<string, string[]>(),
      libraries: [],
      choicesBy: new Map<string, string[]>(),
      dict: { columns: [col], palettes: [], templates: {}, groups: [] },
      taxProbe: new Map([["DMSOrg", probe(["Pacific:Casting"])]]),
    });
    expect(found[0].title).toContain("whole term path");
    // no probe at all = the check simply does not run
    expect(
      dictionaryHealth({
        conflicts: [],
        carriers: new Map<string, string[]>(),
        libraries: [],
        choicesBy: new Map<string, string[]>(),
        dict: { columns: [col], palettes: [], templates: {}, groups: [] },
      }).some((f) => f.title.includes("term path"))
    ).toBe(false);
  });
});

describe("what a write came back with (Phase 4A)", () => {
  it("reads the permissions Phase 4 actually needs", async () => {
    const { parseBasePermissions } = await import("../docs/model");
    // add + edit + delete, as decimal strings the way SharePoint sends them
    expect(parseBasePermissions({ High: "432", Low: "14" })).toEqual({
      add: true,
      edit: true,
      remove: true,
      open: false,
      viewVersions: false,
    });
    // read-only: view without add or edit
    expect(parseBasePermissions({ Low: "1" })).toEqual({
      add: false,
      edit: false,
      remove: false,
      open: false,
      viewVersions: false,
    });
    // the Read level: view, open and version history; Restricted View:
    // view items only (issues 7 / 14 / 15)
    expect(parseBasePermissions({ Low: String(0x1 | 0x20 | 0x40) })).toMatchObject({ open: true, viewVersions: true });
    expect(parseBasePermissions({ Low: String(0x1 | 0x10000) })).toMatchObject({ open: false, viewVersions: false });
    // full control arrives as a mask JS turns negative — the low bits
    // still have to answer correctly
    expect(parseBasePermissions({ Low: "4294967295" })).toEqual({
      add: true,
      edit: true,
      remove: true,
      open: true,
      viewVersions: true,
    });
    // wrapped, or absent, or nonsense — never a throw, never a yes
    expect(parseBasePermissions({ d: { Low: "4" } }).edit).toBe(true);
    expect(parseBasePermissions(null)).toEqual({ add: false, edit: false, remove: false, open: false, viewVersions: false });
    expect(parseBasePermissions({ Low: "not a number" }).add).toBe(false);
  });

  it("surfaces the fields SharePoint refused, and only those", async () => {
    const { validateItemErrors } = await import("../docs/model");
    const errs = validateItemErrors({
      value: [
        { FieldName: "Title", FieldValue: "x", HasException: false, ErrorMessage: null },
        {
          FieldName: "DMSOrg",
          FieldValue: "Nowhere",
          HasException: true,
          ErrorMessage: "The given value is not present in the term set.",
        },
        // an exception with no message still has to be reported
        { FieldName: "DMSType", HasException: true, ErrorMessage: null },
      ],
    });
    expect(errs).toEqual([
      { field: "DMSOrg", message: "The given value is not present in the term set." },
      { field: "DMSType", message: "rejected" },
    ]);
    expect(validateItemErrors({ value: [] })).toEqual([]);
    expect(validateItemErrors(null)).toEqual([]);
  });

  it("carries bytes as one character each, so a re-encode is visible", async () => {
    const { bytesToBinaryString } = await import("../docs/model");
    const bytes = new Uint8Array([0x25, 0x00, 0x7f, 0x80, 0xff]);
    const s = bytesToBinaryString(bytes);
    expect(s.length).toBe(bytes.length);
    expect([...s].map((c) => c.charCodeAt(0))).toEqual([0x25, 0x00, 0x7f, 0x80, 0xff]);
    // the failure the probe is looking for: UTF-8 turns the two bytes
    // above 0x7F into two each, so five bytes land as seven
    expect(new TextEncoder().encode(s).length).toBe(7);
  });

  it("base64 carries the same bytes through a JSON body unharmed", async () => {
    const { bytesToBase64 } = await import("../docs/model");
    const bytes = new Uint8Array([0x25, 0x00, 0x7f, 0x80, 0xff]);
    const b64 = bytesToBase64(bytes);
    // ASCII only, so nothing downstream can re-encode it — that is the
    // whole point of the envelope
    expect(/^[A-Za-z0-9+/=]+$/.test(b64)).toBe(true);
    expect(new TextEncoder().encode(b64).length).toBe(b64.length);
    // and it round-trips to exactly what went in
    expect([...atob(b64)].map((c) => c.charCodeAt(0))).toEqual([0x25, 0x00, 0x7f, 0x80, 0xff]);
  });

  it("digs SharePoint's own sentence out of JSON inside JSON", async () => {
    const { spErrorText } = await import("../docs/model");
    // exactly the shape a check-in refusal arrives in
    const raw = JSON.stringify({
      status: 423,
      message: JSON.stringify({
        "odata.error": {
          code: "-2147024738, Microsoft.SharePoint.SPFileCheckOutException",
          message: { lang: "en-US", value: "The file is not checked out." },
        },
      }),
      source: "https://tenant.sharepoint.com",
    });
    expect(spErrorText(raw)).toBe("The file is not checked out.");
    // the gateway's envelope: "BadGateway" at every level, the real
    // refusal nested in innerError — the sentence must win
    expect(
      spErrorText(
        JSON.stringify({
          error: {
            code: 502,
            message: "BadGateway",
            innerError: {
              status: 500,
              message: "The file is not checked out. You must first check out this document.",
            },
          },
        })
      )
    ).toBe("The file is not checked out. You must first check out this document.");
    // plain text passes through; junk never throws and never comes back empty
    expect(spErrorText("Access denied.")).toBe("Access denied.");
    expect(spErrorText("{not json")).toBe("{not json");
    expect(spErrorText("")).toBe("");
  });

  it("finds the hidden note field in the taxonomy column's schema", async () => {
    const { textFieldGuidFromSchema } = await import("../docs/model");
    // the reference is a GUID attribute, braces and casing SharePoint's
    const xml =
      '<Field Type="TaxonomyFieldType" DisplayName="Document status" ' +
      'TextField="{9A8F1C2D-3B4E-4F5A-8B6C-7D8E9F0A1B2C}" ' +
      'SspId="{aaaa}" TermSetId="{bbbb}" />';
    expect(textFieldGuidFromSchema(xml)).toBe("9a8f1c2d-3b4e-4f5a-8b6c-7d8e9f0a1b2c");
    // no reference = empty, never a guessed name (a guessed name was an
    // ArgumentException in production, 2026-08-03)
    expect(textFieldGuidFromSchema('<Field Type="Text" />')).toBe("");
    expect(textFieldGuidFromSchema("")).toBe("");
  });

  // 2026-12-06, issue 1: the two refusals a person was shown as code
  it("reads SharePoint's sentence out of a reply with text after it", async () => {
    const { spErrorText } = await import("../docs/model");
    // exactly what the probe showed: the reply, then the connector's ids
    const raw =
      '{"odata.error":{"code":"-2147024891, System.UnauthorizedAccessException","message":{"lang":"en-US","value":"Access denied. You do not have permission."}}}\r\n' +
      "clientRequestId: c8b2f7a8-9d9f-436f-b4cf-64959f8325b8\r\nserviceRequestId: c3c955a2-60ac-5000-2911-ff7d8d3f7a4c";
    expect(spErrorText(raw)).toBe("Access denied. You do not have permission.");
    // a brace inside a quoted value does not end the reply early
    expect(spErrorText('{"message":"a } in words"}\nclientRequestId: 1')).toBe("a } in words");
  });

  it("drops the connector's request ids from a plain sentence", async () => {
    const { spErrorText } = await import("../docs/model");
    expect(
      spErrorText(
        "A potentially dangerous Request.Path value was detected from the client (?).\r\nclientRequestId: e4b36b93\r\nserviceRequestId: c3c955a2"
      )
    ).toBe("A potentially dangerous Request.Path value was detected from the client (?).");
  });

  it("puts the app's own words on the two refusals seen", async () => {
    const { spErrorText, SP_BAD_REQUEST_WORDS, SP_NOT_FOUND_WORDS } = await import("../docs/model");
    const expression =
      '{"odata.error":{"code":"-1, Microsoft.SharePoint.Client.InvalidClientQueryException","message":{"lang":"en-US","value":"The expression \\"web/GetFileById(\'372c\')/CheckIn(comment=\'Is this ok\\" is not valid."}}}\r\nclientRequestId: c8b2f7a8';
    expect(spErrorText(expression)).toBe(SP_BAD_REQUEST_WORDS);
    const page =
      "<!DOCTYPE html>\r\n<html>\r\n    <head>\r\n        <title>The resource cannot be found.</title>\r\n        <style>body {font-family:Verdana}</style></head><body><h1>Server Error</h1></body></html>";
    // whole, inside the connector's envelope
    expect(spErrorText(JSON.stringify({ status: 401, message: page }))).toBe(SP_NOT_FOUND_WORDS);
    // and cut short, the way a stored status was before the reply was
    // read first: the angle brackets still written as codes
    const cut = JSON.stringify({ status: 401, message: page }).replace(/</g, "\\u003C").replace(/>/g, "\\u003E").slice(0, 240);
    expect(cut.endsWith("}")).toBe(false);
    expect(spErrorText(cut)).toBe(SP_NOT_FOUND_WORDS);
    // SharePoint's own "does not exist" keeps SharePoint's sentence
    expect(spErrorText('{"odata.error":{"message":{"value":"The file /sites/Dev/Lib/a.docx does not exist."}}}')).toBe(
      "The file /sites/Dev/Lib/a.docx does not exist."
    );
  });

  it("gives another page's title as the sentence", async () => {
    const { spErrorText, htmlTitle } = await import("../docs/model");
    expect(spErrorText("<html><head><title>  Service\n Unavailable </title></head><body>…</body></html>")).toBe("Service Unavailable");
    expect(htmlTitle("a < b and a title in words")).toBe("");
    expect(htmlTitle("")).toBe("");
  });

  it("shortens a reply without cutting through its sentence", async () => {
    const { compactReply, spErrorText, SP_NOT_FOUND_WORDS } = await import("../docs/model");
    const page = `<!DOCTYPE html><html><head><title>The resource cannot be found.</title><style>${"x".repeat(4000)}</style></head></html>`;
    const raw = JSON.stringify({ status: 401, message: page });
    const short = compactReply(raw);
    expect(short).toBe('{"status":401,"message":"The resource cannot be found."}');
    expect(spErrorText(short)).toBe(SP_NOT_FOUND_WORDS);
    // the readers that look for a status code still find it
    expect(/\b40[134]\b/.test(short)).toBe(true);
    // anything that is not a page is cut as before
    expect(compactReply("y".repeat(2000))).toHaveLength(1500);
    expect(compactReply("Access denied.")).toBe("Access denied.");
  });
});

describe("add a document — the write recipe (4C)", () => {
  it("routes each kind through the surface the probe proved", async () => {
    const { splitAddWrites } = await import("../docs/model");
    const { formValues, patch } = splitAddWrites([
      { internal: "Title", kind: "text", text: "  Weighbridge plan  " },
      { internal: "DMSDocumentType", kind: "choice", text: "Procedure" },
      { internal: "DMSEffective", kind: "date", text: "2026-09-01" },
      { internal: "DMSDocumentStatus", kind: "taxonomy", label: "Draft", termId: "t-1" },
      { internal: "DMSOrg", kind: "taxonomy", label: "Casting", termId: "t-2", multi: true },
    ]);
    // text + choice: ValidateUpdateListItem, trimmed
    expect(formValues).toEqual([
      { FieldName: "Title", FieldValue: "Weighbridge plan" },
      { FieldName: "DMSDocumentType", FieldValue: "Procedure" },
    ]);
    // terms: the one accepted shape (probe run six); multi = array of one
    expect(patch.DMSDocumentStatus).toEqual({ Value: "Draft", TermGuid: "t-1", WssId: -1 });
    expect(patch.DMSOrg).toEqual([{ Value: "Casting", TermGuid: "t-2", WssId: -1 }]);
    // dates ride the tabular surface as ISO, not a locale guess
    expect(patch.DMSEffective).toBe("2026-09-01");
  });

  it("an empty editor writes nothing at all", async () => {
    const { splitAddWrites } = await import("../docs/model");
    const { formValues, patch } = splitAddWrites([
      { internal: "A", kind: "text", text: "   " },
      { internal: "B", kind: "date", text: "" },
      { internal: "C", kind: "taxonomy", label: "", termId: "" },
      { internal: "D", kind: "taxonomy", label: "Orphan", termId: "" },
      { internal: "E", kind: "person", people: [] },
      { internal: "F", kind: "person", people: [{ email: "  ", name: "No address" }] },
    ]);
    expect(formValues).toEqual([]);
    expect(Object.keys(patch)).toEqual([]);
  });

  it("people travel as claims keys through the forms engine", async () => {
    const { splitAddWrites } = await import("../docs/model");
    const { formValues, patch } = splitAddWrites([
      {
        internal: "DMSOwner",
        kind: "person",
        people: [{ email: "Ben@Pechey.com", name: "Ben" }],
      },
      {
        internal: "DMSApprovers",
        kind: "person",
        people: [
          { email: "a@pechey.com", name: "A" },
          { email: "b@pechey.com", name: "B" },
        ],
      },
    ]);
    // single and multi are the same shape — a JSON array of claims keys,
    // resolved server-side; emails lowercased on the way through
    expect(formValues).toEqual([
      {
        FieldName: "DMSOwner",
        FieldValue: JSON.stringify([{ Key: "i:0#.f|membership|ben@pechey.com" }]),
      },
      {
        FieldName: "DMSApprovers",
        FieldValue: JSON.stringify([
          { Key: "i:0#.f|membership|a@pechey.com" },
          { Key: "i:0#.f|membership|b@pechey.com" },
        ]),
      },
    ]);
    expect(Object.keys(patch)).toEqual([]);
  });

  it("a new document completes in ONE forms-engine call", async () => {
    const { newDocumentWrites } = await import("../docs/model");
    const { formValues, taxInternals, patch } = newDocumentWrites([
      { internal: "Title", kind: "text", text: "Weighbridge plan" },
      { internal: "DMSEffective", kind: "date", text: "2026-09-01" },
      { internal: "DMSDocumentStatus", kind: "taxonomy", label: "Draft", termId: "t-1" },
      { internal: "DMSOrg", kind: "taxonomy", label: "Casting", termId: "t-2", multi: true },
      { internal: "DMSOwner", kind: "person", people: [{ email: "ben@pechey.com", name: "B" }] },
    ]);
    // everything becomes a form value — dates in the SITE's short
    // format (the validator's only accepted shape), taxonomy as the
    // flow-standard Label|guid, person as claims JSON
    expect(formValues).toEqual([
      { FieldName: "Title", FieldValue: "Weighbridge plan" },
      {
        FieldName: "DMSOwner",
        FieldValue: JSON.stringify([{ Key: "i:0#.f|membership|ben@pechey.com" }]),
      },
      { FieldName: "DMSEffective", FieldValue: "9/1/2026" },
      { FieldName: "DMSDocumentStatus", FieldValue: "Draft|t-1" },
      { FieldName: "DMSOrg", FieldValue: "Casting|t-2" },
    ]);
    // the fallback knows which columns are taxonomy, and holds the
    // proven term-object shapes for exactly those
    expect(taxInternals).toEqual(["DMSDocumentStatus", "DMSOrg"]);
    expect(patch).toEqual({
      DMSDocumentStatus: { Value: "Draft", TermGuid: "t-1", WssId: -1 },
      DMSOrg: [{ Value: "Casting", TermGuid: "t-2", WssId: -1 }],
    });
    // nothing filled in = nothing to write, nothing to fall back to
    const empty = newDocumentWrites([{ internal: "X", kind: "taxonomy", label: "", termId: "" }]);
    expect(empty.formValues).toEqual([]);
    expect(empty.taxInternals).toEqual([]);
  });

  it("reads a site-locale date back (residual issue 3, 2026-10-20)", async () => {
    const { parseSiteDate } = await import("../docs/model");
    expect(parseSiteDate("17/08/2027", 3081)).toBe("2027-08-17");
    expect(parseSiteDate("8/17/2027", 1033)).toBe("2027-08-17");
    expect(parseSiteDate("17/08/2027 00:00", 2057)).toBe("2027-08-17");
    expect(parseSiteDate("2027-08-17", 3081)).toBe("2027-08-17");
    expect(parseSiteDate("17/08/2027", 1033)).toBe(""); // month 17
    expect(parseSiteDate("next year", 3081)).toBe("");
    expect(parseSiteDate("", 3081)).toBe("");
  });
  it("writes dates the way the site's locale reads them", async () => {
    const { formatDateForLocale } = await import("../docs/model");
    // the measured refusal: "Enter a date like this: 2/23/2012" — en-US
    expect(formatDateForLocale("2026-09-01", 1033)).toBe("9/1/2026");
    // day-first locales put the day first (padding is the ICU's
    // business, the ORDER is ours to guarantee)
    const au = formatDateForLocale("2026-09-01", 3081).match(/\d+/g)?.map(Number);
    expect(au).toEqual([1, 9, 2026]);
    // parsed by parts: no timezone shift can move the day
    expect(formatDateForLocale("2026-01-01", 1033)).toBe("1/1/2026");
    // an unknown locale falls back to en-US; a non-ISO string passes
    // through untouched for the validator to judge
    expect(formatDateForLocale("2026-09-01", 99999)).toBe("9/1/2026");
    expect(formatDateForLocale("tomorrow", 1033)).toBe("tomorrow");
  });

  it("orders properties the way the dictionary reads (form + preview)", async () => {
    const { sortByDictionary } = await import("../docs/model");
    const dict = ["DMSDocumentID", "DMSDocumentType", "DMSStatus", "DMSOwner"];
    expect(sortByDictionary(["DMSOwner", "DMSStatus", "DMSDocumentID"], dict)).toEqual([
      "DMSDocumentID",
      "DMSStatus",
      "DMSOwner",
    ]);
    // unknown to the dictionary = keep relative order, at the end
    expect(sortByDictionary(["Zeta", "DMSOwner", "Alpha"], dict)).toEqual([
      "DMSOwner",
      "Zeta",
      "Alpha",
    ]);
    expect(sortByDictionary([], dict)).toEqual([]);
  });

  it("lists libraries standards-first, the way the site reads", async () => {
    const { sortLibrariesForDisplay } = await import("../docs/model");
    const lib = (libType: string, name: string, title = "") => ({
      libType,
      name,
      config: { title },
    });
    const sorted = sortLibrariesForDisplay([
      lib("template", "Templates"),
      lib("record", "Records"),
      lib("working", "Working Documents"),
      lib("standard", "Standards"),
      lib("revision", "Standards Revision"),
    ]);
    expect(sorted.map((l) => l.name)).toEqual([
      "Standards",
      "Working Documents",
      "Standards Revision",
      "Records",
      "Templates",
    ]);
    // same type: display name decides, and the display override wins
    const two = sortLibrariesForDisplay([
      lib("working", "ZZZ internal", "Alpha docs"),
      lib("working", "Beta docs"),
    ]);
    expect(two.map((l) => l.config.title || l.name)).toEqual(["Alpha docs", "Beta docs"]);
  });

  it("makes a name SharePoint will take", async () => {
    const { sanitizeFileName } = await import("../docs/model");
    expect(sanitizeFileName('Q3: "Casting" <plan>?')).toBe("Q3 Casting plan");
    expect(sanitizeFileName("  trailing dots... ")).toBe("trailing dots");
    expect(sanitizeFileName("###")).toBe("");
    expect(sanitizeFileName("plain name")).toBe("plain name");
  });
});

describe("lifecycle mapping (5A)", () => {
  it("round-trips through the site dictionary, keyed lowercase", async () => {
    const { parseAppDocsConfig, serializeAppDocsConfig, emptyAppDocsConfig, stageOfTerm } =
      await import("../docs/model");
    const cfg = emptyAppDocsConfig();
    cfg.siteUrl = "https://x/sites/Dev";
    cfg.controllersGroupId = "g-1";
    cfg.controllersGroupName = "Document controllers";
    cfg.sites["x/sites/dev"] = {
      columns: [],
      palettes: [],
      templates: {},
      groups: [],
      lifecycle: { "aaa-1": "approved", "bbb-2": "draft" },
    };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg));
    expect(back.controllersGroupId).toBe("g-1");
    expect(back.controllersGroupName).toBe("Document controllers");
    const dict = back.sites["x/sites/dev"];
    expect(stageOfTerm(dict, "AAA-1")).toBe("approved");
    expect(stageOfTerm(dict, "bbb-2")).toBe("draft");
    expect(stageOfTerm(dict, "missing")).toBe("");
    // junk stages are dropped at parse, never smuggled into the enum
    const dirty = parseAppDocsConfig(
      JSON.stringify({ sites: { k: { lifecycle: { x: "nonsense", y: "obsolete" } } } })
    );
    expect(dirty.sites.k.lifecycle).toEqual({ y: "obsolete" });
  });

  it("suggests stages with the approval filter's own vocabulary", async () => {
    const { suggestStageForLabel } = await import("../docs/model");
    expect(suggestStageForLabel("Draft")).toBe("draft");
    expect(suggestStageForLabel("In Review")).toBe("inReview");
    expect(suggestStageForLabel("Awaiting Review")).toBe("inReview");
    // review is content work; approval is sign-off — two circulations,
    // two stages (Ben, 2026-08-04)
    expect(suggestStageForLabel("Awaiting Approval")).toBe("inApproval");
    expect(suggestStageForLabel("In Approval")).toBe("inApproval");
    expect(suggestStageForLabel("Approved")).toBe("approved");
    expect(suggestStageForLabel("Current")).toBe("approved");
    expect(suggestStageForLabel("Superseded")).toBe("superseded");
    expect(suggestStageForLabel("Retired")).toBe("obsolete");
    // no opinion is an answer — the admin decides
    expect(suggestStageForLabel("Banana")).toBe("");
  });

  it("reports the gaps commands would fall into — every workflow stage", async () => {
    const { lifecycleHealth } = await import("../docs/model");
    const dict = {
      columns: [],
      palettes: [],
      templates: {},
      groups: [],
      lifecycle: { "t-1": "draft" as const },
    };
    const terms = [
      { id: "t-1", label: "Draft" },
      { id: "t-2", label: "Approved" },
    ];
    const found = lifecycleHealth(dict, terms);
    expect(found.some((f) => f.title.includes("without a lifecycle stage"))).toBe(true);
    // a stage with no term means its commands are silently withheld —
    // the "no Approve button" mystery (Ben, 2026-08-04) — so EVERY
    // workflow stage without a term warns by name
    expect(found.some((f) => f.title.includes("mapped as Approved"))).toBe(true);
    expect(found.some((f) => f.title.includes("mapped as Awaiting owner approval"))).toBe(true);
    expect(found.some((f) => f.title.includes("mapped as In review"))).toBe(true);
    // silence needs the whole road mapped
    const allTerms = [
      { id: "t-1", label: "Draft" },
      { id: "t-2", label: "In Review" },
      { id: "t-3", label: "Awaiting Approval" },
      { id: "t-4", label: "Awaiting Owner Approval" },
      { id: "t-5", label: "Approved" },
    ];
    const full = {
      ...dict,
      lifecycle: {
        "t-1": "draft" as const,
        "t-2": "inReview" as const,
        "t-3": "inApproval" as const,
        "t-4": "inOwnerApproval" as const,
        "t-5": "approved" as const,
      },
    };
    // the approval road fully mapped: no WARNINGS — retirement's gaps
    // (superseded/obsolete, 5D) are INFO: visible, not nagging
    const fullFound = lifecycleHealth(full, allTerms);
    expect(fullFound.filter((f) => f.level === "warn")).toEqual([]);
    expect(fullFound.map((f) => f.level)).toEqual(["info", "info"]);
    expect(fullFound.some((f) => f.title.includes("mapped as Superseded"))).toBe(true);
    expect(fullFound.some((f) => f.title.includes("mapped as Obsolete"))).toBe(true);
    // no terms readable = nothing to judge
    expect(lifecycleHealth(dict, [])).toEqual([]);
  });

  it("lists a stage's terms — what a command writes", async () => {
    const { termsForStage } = await import("../docs/model");
    const dict = {
      columns: [],
      palettes: [],
      templates: {},
      groups: [],
      lifecycle: {
        "t-1": "approved" as const,
        "t-2": "approved" as const,
        "t-3": "draft" as const,
      },
    };
    expect(termsForStage(dict, "approved")).toEqual(["t-1", "t-2"]);
    expect(termsForStage(dict, "obsolete")).toEqual([]);
    expect(termsForStage({ columns: [], palettes: [], templates: {}, groups: [] }, "draft")).toEqual([]);
  });
});

describe("edit-properties prefill (5H1)", () => {
  it("keeps taxonomy term ids, cuts dates to yyyy-mm-dd, skips people", async () => {
    const { prefillFromItem } = await import("../docs/model");
    const fields = [
      { internal: "DMSDocumentType", title: "", type: "Invalid", required: false, choices: [], isTaxonomy: true, termSetId: "" },
      { internal: "DMSTags", title: "", type: "Invalid", required: false, choices: [], isTaxonomy: true, termSetId: "" },
      { internal: "DMSEffectiveDate", title: "", type: "DateTime", required: false, choices: [], isTaxonomy: false, termSetId: "" },
      { internal: "Title", title: "", type: "Text", required: false, choices: [], isTaxonomy: false, termSetId: "" },
      { internal: "DMSOwner", title: "", type: "User", required: false, choices: [], isTaxonomy: false, termSetId: "" },
    ];
    const got = prefillFromItem(
      {
        DMSDocumentType: { Label: "Procedure", TermGuid: "t-1", WssId: 7 },
        // multi taxonomy: the FIRST term prefills (the editor is single-pick)
        DMSTags: [
          { Label: "Safety", TermGuid: "t-2" },
          { Label: "Ops", TermGuid: "t-3" },
        ],
        DMSEffectiveDate: "2026-08-07T00:00:00Z",
        Title: "Metal Despatch",
        DMSOwner: 7, // person = lookup id only; emails ride the RLDAS row
      },
      fields as never
    );
    expect(got.get("DMSDocumentType")).toEqual({ term: { label: "Procedure", termId: "t-1" }, terms: [{ label: "Procedure", termId: "t-1" }] });
    // multi taxonomy: EVERY term prefills (A9, 2026-10-06); the first is the single twin
    expect(got.get("DMSTags")).toEqual({
      term: { label: "Safety", termId: "t-2" },
      terms: [{ label: "Safety", termId: "t-2" }, { label: "Ops", termId: "t-3" }],
    });
    expect(got.get("DMSEffectiveDate")).toEqual({ text: "2026-08-07" });
    expect(got.get("Title")).toEqual({ text: "Metal Despatch" });
    // a number is stringified — but a person id is still a number, and
    // the form treats it as text ONLY when the field is not a person…
    // person columns are prefilled from RLDAS emails by the dialog, so
    // whatever lands here for them is ignored by the person editor
    expect(got.has("MissingColumn")).toBe(false);
  });

  it("tolerates nulls, absent columns and junk shapes", async () => {
    const { prefillFromItem } = await import("../docs/model");
    const fields = [
      { internal: "A", title: "", type: "Text", required: false, choices: [], isTaxonomy: false, termSetId: "" },
      { internal: "B", title: "", type: "Invalid", required: false, choices: [], isTaxonomy: true, termSetId: "" },
      { internal: "C", title: "", type: "DateTime", required: false, choices: [], isTaxonomy: false, termSetId: "" },
    ];
    const got = prefillFromItem(
      { A: null, B: "not an object", C: 12345 },
      fields as never
    );
    expect(got.size).toBe(0);
  });
});

describe("lifecycle commands (5B/5C — the settled workflow)", () => {
  const gates = (over: Partial<Record<string, boolean>> = {}) => ({
    isApprover: false,
    hasApprovers: false,
    hasReviewers: false,
    isOwner: false,
    isAdmin: false,
    isEditor: false,
    ...over,
  });

  it("review is mandatory when reviewers are named; approval entry depends on approvers", async () => {
    const { lifecycleCommandsFor } = await import("../docs/model");
    // no reviewers: a draft may skip straight to approval — and BOTH
    // submits are primary, so the decision card offers both directly
    // (Ben, 2026-08-09: the second road was hiding in the ⋯ overflow)
    const free = lifecycleCommandsFor("draft", gates());
    expect(free.map((c) => c.key)).toEqual(["submitReview", "submitApproval"]);
    expect(free.every((c) => c.primary)).toBe(true);
    // no approvers named → submission lands at the OWNER's stage, and
    // the button SAYS so — "for approval" would promise a round that
    // won't happen
    expect(free[1].to).toBe("inOwnerApproval");
    expect(free[1].label).toBe("Submit for owner approval");
    // approvers named → the endorsement stage first, plain label
    const withApprovers = lifecycleCommandsFor("draft", gates({ hasApprovers: true }));
    expect(withApprovers[1].to).toBe("inApproval");
    expect(withApprovers[1].label).toBe("Submit for approval");
    // reviewers named = review round MANDATORY (Ben, 2026-08-04)
    expect(lifecycleCommandsFor("draft", gates({ hasReviewers: true })).map((c) => c.key)).toEqual([
      "submitReview",
    ]);
    expect(
      lifecycleCommandsFor("inReview", gates({ hasApprovers: true })).map((c) => c.key)
    ).toEqual(["submitApproval", "requestRevision"]);
  });

  it("in review: a finished reviewer is not asked again, the submit turns solid when all are in (2026-11-23)", async () => {
    const { lifecycleCommandsFor } = await import("../docs/model");
    const g = (over: Record<string, unknown>) =>
      ({ ...gates({ hasApprovers: true, hasReviewers: true }), ...over }) as never;
    // not yet read: exactly as before — the reviewer's act, then the submit
    const unknown = lifecycleCommandsFor("inReview", g({ isReviewer: true }));
    expect(unknown.map((c) => c.key)).toEqual(["reviewComplete", "submitApproval", "requestRevision"]);
    expect(unknown[1].card).toBeUndefined();
    // the reviewer has finished, another has not: no "Review complete",
    // the submit an outline button on the card
    const waiting = lifecycleCommandsFor("inReview", g({ isReviewer: true, reviewDone: true, reviewsOpen: 1 }));
    expect(waiting.map((c) => c.key)).toEqual(["submitApproval", "requestRevision"]);
    expect(waiting[0].primary).toBe(false);
    expect(waiting[0].card).toBe(true);
    // a reviewer still to finish keeps their button; the submit stays outline
    const mine = lifecycleCommandsFor("inReview", g({ isReviewer: true, reviewDone: false, reviewsOpen: 2 }));
    expect(mine.map((c) => c.key)).toEqual(["reviewComplete", "submitApproval", "requestRevision"]);
    expect(mine[0].primary).toBe(true);
    expect(mine[1].primary).toBe(false);
    // every review in: the submit is the one solid button
    const done = lifecycleCommandsFor("inReview", g({ isReviewer: true, reviewDone: true, reviewsOpen: 0 }));
    expect(done.map((c) => c.key)).toEqual(["submitApproval", "requestRevision"]);
    expect(done[0].primary).toBe(true);
    expect(done[0].card).toBeUndefined();
  });

  it("review progress: who is outstanding, and when this reviewer finished (2026-11-23)", async () => {
    const { reviewProgress } = await import("../docs/model");
    // newest first, as the version history arrives
    const versions = [
      { comment: "Review complete by Kat Lee — looks right", author: "Kat Lee", when: "2026-11-21T02:00:00Z" },
      { comment: "Submitted for review", author: "Ben O", when: "2026-11-20T02:00:00Z" },
      { comment: "Review complete by Sam Poe", author: "Sam Poe", when: "2026-11-10T02:00:00Z" },
    ];
    const names = ["Kat Lee", "Sam Poe"];
    // Kat finished this round; Sam's tick was the round before
    expect(reviewProgress(versions, names, "kat lee")).toEqual({
      outstanding: ["Sam Poe"],
      mineDone: true,
      mineAt: "2026-11-21T02:00:00Z",
    });
    expect(reviewProgress(versions, names, "Sam Poe")).toEqual({
      outstanding: ["Sam Poe"],
      mineDone: false,
      mineAt: "",
    });
    // not a reviewer: never "done", the outstanding list still reads
    expect(reviewProgress(versions, names, "")).toEqual({ outstanding: ["Sam Poe"], mineDone: false, mineAt: "" });
    expect(reviewProgress(versions, names, "Someone Else").mineDone).toBe(false);
  });

  it("approval is two steps: approvers endorse (minor), the owner's word is major", async () => {
    const { lifecycleCommandsFor } = await import("../docs/model");
    // approvers' step: an approver endorses it ONWARD, as a minor
    const endorse = lifecycleCommandsFor("inApproval", gates({ isApprover: true, hasApprovers: true }));
    expect(endorse[0].key).toBe("approve");
    expect(endorse[0].to).toBe("inOwnerApproval");
    expect(endorse[0].major).toBe(false);
    // the owner is NOT gated in at the approvers' step by ownership…
    expect(
      lifecycleCommandsFor("inApproval", gates({ hasApprovers: true, isOwner: true })).map((c) => c.key)
    ).toEqual(["requestRevision"]);
    // …their word comes at THEIR stage, and it is the major
    const final = lifecycleCommandsFor("inOwnerApproval", gates({ isOwner: true }));
    expect(final[0].key).toBe("approve");
    expect(final[0].to).toBe("approved");
    expect(final[0].major).toBe(true);
    // admins stand in at both steps; bystanders can only send it back
    expect(
      lifecycleCommandsFor("inApproval", gates({ isAdmin: true }))[0].key
    ).toBe("approve");
    expect(
      lifecycleCommandsFor("inOwnerApproval", gates({ isAdmin: true }))[0].key
    ).toBe("approve");
    expect(lifecycleCommandsFor("inOwnerApproval", gates()).map((c) => c.key)).toEqual([
      "requestRevision",
    ]);
  });

  it("approved offers Start revision (gated), which stays checked out", async () => {
    const { lifecycleCommandsFor } = await import("../docs/model");
    const revise = lifecycleCommandsFor("approved", gates({ isOwner: true }));
    expect(revise[0].key).toBe("revise");
    // the whole revision lives inside the check-out: no check-in, and
    // Discard reverts everything (Ben, 2026-08-04)
    expect(revise[0].staysCheckedOut).toBe(true);
    expect(lifecycleCommandsFor("approved", gates())).toEqual([]);
    expect(lifecycleCommandsFor("", gates({ isAdmin: true }))).toEqual([]);
  });

  it("a granted revision editor (5G3) drives the cycle but signs nothing", async () => {
    const { lifecycleCommandsFor } = await import("../docs/model");
    // the grant's whole point: Start revision on the approved document…
    expect(lifecycleCommandsFor("approved", gates({ isEditor: true })).map((c) => c.key)).toEqual([
      "revise",
    ]);
    // …but NO approval standing at either sign-off step, and no
    // retirement — the editor asks, the owner answers
    expect(
      lifecycleCommandsFor("inOwnerApproval", gates({ isEditor: true })).map((c) => c.key)
    ).toEqual(["requestRevision"]);
    expect(
      lifecycleCommandsFor("inApproval", gates({ isEditor: true, hasApprovers: true })).map(
        (c) => c.key
      )
    ).toEqual(["requestRevision"]);
    expect(lifecycleCommandsFor("superseded", gates({ isEditor: true }))).toEqual([]);
  });

  it("retirement (5D): the owner ends a document's life, and can undo it", async () => {
    const { lifecycleCommandsFor, LIFECYCLE_COMMANDS } = await import("../docs/model");
    // the owner (or an admin) retires; an approver endorses content —
    // they don't decide a document's end of life
    expect(lifecycleCommandsFor("approved", gates({ isOwner: true })).map((c) => c.key)).toEqual([
      "revise",
      "markSuperseded",
      "markObsolete",
    ]);
    expect(lifecycleCommandsFor("approved", gates({ isAdmin: true })).map((c) => c.key)).toEqual([
      "revise",
      "markSuperseded",
      "markObsolete",
    ]);
    expect(lifecycleCommandsFor("approved", gates({ isApprover: true })).map((c) => c.key)).toEqual([
      "revise",
    ]);
    // both retired stages offer the road back — to the owner or an admin
    expect(lifecycleCommandsFor("superseded", gates({ isOwner: true })).map((c) => c.key)).toEqual([
      "reinstate",
    ]);
    expect(lifecycleCommandsFor("obsolete", gates({ isAdmin: true })).map((c) => c.key)).toEqual([
      "reinstate",
    ]);
    expect(lifecycleCommandsFor("superseded", gates())).toEqual([]);
    expect(lifecycleCommandsFor("obsolete", gates({ isApprover: true }))).toEqual([]);
    // all three are minor status writes with a REQUIRED reason — the
    // superseded reason names the successor, and the approved major is
    // never disturbed, which is why reinstate needs no re-approval
    const by = Object.fromEntries(LIFECYCLE_COMMANDS.map((c) => [c.key, c]));
    for (const k of ["markSuperseded", "markObsolete", "reinstate"] as const) {
      expect(by[k].major).toBe(false);
      expect(by[k].needsReason).toBe(true);
    }
    expect(by.reinstate.to).toBe("approved");
  });

  it("revision demands its reason", async () => {
    const { LIFECYCLE_COMMANDS } = await import("../docs/model");
    const by = Object.fromEntries(LIFECYCLE_COMMANDS.map((c) => [c.key, c]));
    expect(by.requestRevision.needsReason).toBe(true);
    expect(by.approve.needsReason).toBe(false);
  });

  it("each command that demands a reason asks its own question", async () => {
    const { LIFECYCLE_COMMANDS } = await import("../docs/model");
    const asking = LIFECYCLE_COMMANDS.filter((c) => c.needsReason);
    for (const c of asking) expect(c.reasonPrompt ?? "").not.toBe("");
    // no two steps share a question
    expect(new Set(asking.map((c) => c.reasonPrompt)).size).toBe(asking.length);
  });

  it("resolves the term a command writes, or refuses to offer it", async () => {
    const { termForStage } = await import("../docs/model");
    const dict = {
      columns: [],
      palettes: [],
      templates: {},
      groups: [],
      lifecycle: { "t-appr": "approved" as const, "t-gone": "inReview" as const },
    };
    const terms = [
      { id: "T-APPR", label: "Approved" },
      { id: "t-draft", label: "Draft" },
    ];
    // id casing tolerated; label comes back real-cased for the write
    expect(termForStage(dict, "approved", terms)).toEqual({ id: "T-APPR", label: "Approved" });
    // mapped to a term the set no longer has = null, command withheld
    expect(termForStage(dict, "inReview", terms)).toBeNull();
    expect(termForStage(dict, "obsolete", terms)).toBeNull();
  });
});

describe("view templates (C5)", () => {
  const sc = (internal: string, role = "") => ({
    internal,
    label: "",
    role,
    available: true,
    termSetId: "",
    isDate: false,
    filterable: true,
    group: "",
  });
  const dict = {
    columns: [sc("DMSType", "docType"), sc("DMSOwner", "owner"), sc("DMSStatus", "status"), sc("Notes")],
    palettes: [],
    templates: {},
    groups: [],
  };

  it("falls back to the roles a type implies, in dictionary order", async () => {
    const { templateFor } = await import("../docs/model");
    // nothing configured: standards open with type, owner, status
    expect(templateFor(dict, "standard")).toEqual(["DMSType", "DMSOwner", "DMSStatus"]);
    // a plain column is not implied by any role
    expect(templateFor(dict, "standard")).not.toContain("Notes");
  });

  it("prefers a stored template but drops columns the site dropped", async () => {
    const { templateFor } = await import("../docs/model");
    const withTmpl = { ...dict, templates: { record: ["DMSOwner", "Vanished", "Notes"] } };
    expect(templateFor(withTmpl, "record")).toEqual(["DMSOwner", "Notes"]);
    // and a template emptied by that filtering falls back rather than
    // leaving a library with no columns at all
    const stale = { ...dict, templates: { record: ["Vanished"] } };
    expect(templateFor(stale, "record").length).toBeGreaterThan(0);
  });

  it("applying REPLACES the ticks, and matching ignores order", async () => {
    const { applyViewTemplate, matchesTemplate } = await import("../docs/model");
    const cfg = {
      title: "",
      renditionPath: "",
      statusColors: {},
      columns: [
        dictCol("DMSType", "", "", { inDefault: true }),
        dictCol("DMSOwner", "", "", { inDefault: false }),
      ],
    };
    const out = applyViewTemplate(cfg, ["DMSOwner"]);
    // the old tick is cleared, not merged — otherwise the result is
    // neither the template nor what was there before
    expect(out.columns.map((c) => c.inDefault)).toEqual([false, true]);
    expect(matchesTemplate(out, ["DMSOwner"])).toBe(true);
    expect(matchesTemplate(out, ["DMSOwner", "Modified"])).toBe(true);
    expect(matchesTemplate(out, ["DMSType"])).toBe(false);
  });

  it("round-trips templates through the app config", async () => {
    const { parseAppDocsConfig, serializeAppDocsConfig, emptyAppDocsConfig } = await import("../docs/model");
    const cfg = {
      ...emptyAppDocsConfig(),
      sites: { "https://x/sites/d": { ...dict, templates: { working: ["DMSOwner"], bogus: ["X"] } } },
    };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg as never));
    expect(back.sites["https://x/sites/d"].templates.working).toEqual(["DMSOwner"]);
    // an unknown library type is not a template
    expect((back.sites["https://x/sites/d"].templates as Record<string, unknown>).bogus).toBeUndefined();
  });
});

// ---- Part II: the one column manager (consolidation plan, 2026-08-10)

describe("Part II column model", () => {
  const pcol = (
    internal: string,
    over: Partial<import("../docs/model").SiteColumn> = {}
  ): import("../docs/model").SiteColumn => ({
    internal,
    label: "",
    role: "",
    available: true,
    termSetId: "",
    isDate: false,
    filterable: true,
    group: "",
    ...over,
  });

  it("group, types and groups round-trip sparsely; old payloads stay typeless", async () => {
    const { parseAppDocsConfig, serializeAppDocsConfig, emptyAppDocsConfig } = await import(
      "../docs/model"
    );
    const cfg = {
      ...emptyAppDocsConfig(),
      siteUrl: "https://x/sites/d",
      sites: {
        "https://x/sites/d": {
          columns: [
            pcol("DMSStatus", { group: "Control", types: { standard: "default" as const } }),
            pcol("DMSTags", { types: { working: "on" as const } }),
            pcol("Legacy"), // no types — must stay undefined through the trip
          ],
          palettes: [],
          templates: {},
          groups: ["Control", "Identity"],
        },
      },
    };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg)).sites["https://x/sites/d"];
    expect(back.groups).toEqual(["Control", "Identity"]);
    expect(back.columns[0].group).toBe("Control");
    expect(back.columns[0].types).toEqual({ standard: "default" });
    expect(back.columns[1].types).toEqual({ working: "on" });
    expect(back.columns[2].types).toBeUndefined();
    // garbage states and unknown types are dropped, not kept broken
    const messy = parseAppDocsConfig(
      JSON.stringify({
        sites: {
          "https://x/sites/d": {
            columns: [{ internal: "A", types: { standard: "maybe", template: "on" } }],
          },
        },
      })
    );
    expect(messy.sites["https://x/sites/d"].columns[0].types).toBeUndefined();
  });

  it("defaults and offerings cross-filter by the types in view; revision mirrors standard", async () => {
    const { columnsForTypes, defaultColumnsFor, emptySiteDictionary } = await import(
      "../docs/model"
    );
    const dict = {
      ...emptySiteDictionary(),
      columns: [
        pcol("DMSStatus", { types: { standard: "default" as const } }),
        pcol("DMSAdded", { types: { record: "default" as const } }),
        pcol("DMSTags", { types: { standard: "on" as const, working: "on" as const } }),
        pcol("Hidden", { types: {} }),
      ],
    };
    // one type: its defaults alone
    expect(defaultColumnsFor(dict, ["standard"])).toEqual(["DMSStatus"]);
    // a mixed view shows the UNION, dictionary-ordered
    expect(defaultColumnsFor(dict, ["standard", "record"])).toEqual(["DMSStatus", "DMSAdded"]);
    // available-but-not-default is offered, never defaulted
    expect(columnsForTypes(dict, ["working"])).toEqual(["DMSTags"]);
    expect(defaultColumnsFor(dict, ["working"])).toEqual([]);
    // revision libraries read the standard cells; template contributes nothing
    expect(defaultColumnsFor(dict, ["revision"])).toEqual(["DMSStatus"]);
    expect(columnsForTypes(dict, ["template"])).toEqual([]);
    // hidden everywhere = unavailable everywhere
    expect(columnsForTypes(dict, ["standard", "record", "working"])).not.toContain("Hidden");
  });

  it("dialog sections follow group order, orphans after, ungrouped last", async () => {
    const { dialogSections, emptySiteDictionary } = await import("../docs/model");
    const dict = {
      ...emptySiteDictionary(),
      groups: ["Identity", "Control"],
      columns: [
        pcol("DMSStatus", { group: "Control", types: { standard: "on" as const } }),
        pcol("DMSId", { group: "Identity", types: { standard: "default" as const } }),
        pcol("DMSOdd", { group: "Elsewhere", types: { standard: "on" as const } }),
        pcol("DMSLoose", { types: { standard: "on" as const } }),
        pcol("DMSWorking", { group: "Identity", types: { working: "on" as const } }),
      ],
    };
    expect(dialogSections(dict, "standard")).toEqual([
      { heading: "Identity", columns: ["DMSId"] },
      { heading: "Control", columns: ["DMSStatus"] },
      { heading: "Elsewhere", columns: ["DMSOdd"] },
      { heading: "", columns: ["DMSLoose"] },
    ]);
    // the other type's columns never leak into this type's dialog
    expect(dialogSections(dict, "working")).toEqual([
      { heading: "Identity", columns: ["DMSWorking"] },
    ]);
    // template libraries take no sections at all
    expect(dialogSections(dict, "template")).toEqual([]);
  });

  it("deriveTypeStates unions the per-library past — widens, never narrows", async () => {
    const { deriveTypeStates, emptySiteDictionary } = await import("../docs/model");
    const lib = (libType: string, columns: { internal: string; available: boolean; inDefault: boolean }[]) => ({
      libType,
      config: {
        columns: columns.map((c) => ({
          ...c,
          label: "",
          role: "",
          termSetId: "",
        })),
      },
    });
    const dict = {
      ...emptySiteDictionary(),
      templates: { record: ["DMSTemplated"] },
      columns: [
        pcol("DMSStatus"),
        pcol("DMSTemplated"),
        pcol("Untouched", { types: { working: "on" as const } }),
      ],
    };
    const derived = deriveTypeStates(dict, [
      // two standards libraries disagree — the union wins (default > on)
      lib("standard", [{ internal: "DMSStatus", available: true, inDefault: false }]),
      lib("standard", [{ internal: "DMSStatus", available: true, inDefault: true }]),
      // a revision library's config counts toward STANDARD
      lib("revision", [{ internal: "DMSTemplated", available: true, inDefault: false }]),
      lib("working", []),
    ]);
    const by = new Map(derived.columns.map((c) => [c.internal, c.types]));
    expect(by.get("DMSStatus")).toEqual({ standard: "default" });
    // the C5 template seeds the type's default even with no library tick
    expect(by.get("DMSTemplated")).toEqual({ standard: "on", record: "default" });
    // an already-typed column is never touched
    expect(by.get("Untouched")).toEqual({ working: "on" });
    // the input dict is not mutated (pure)
    expect(dict.columns[0].types).toBeUndefined();
    // no libraries at all: a legacy-available column reads "on" everywhere
    const bare = deriveTypeStates(
      { ...emptySiteDictionary(), columns: [pcol("A"), pcol("B", { available: false })] },
      []
    );
    expect(bare.columns[0].types).toEqual({ standard: "on", record: "on", working: "on" });
    expect(bare.columns[1].types).toEqual({});
  });

  it("mirrorCellsToConfig writes the flags FROM the cells (S3)", async () => {
    const { mirrorCellsToConfig, emptySiteDictionary } = await import("../docs/model");
    const dict = {
      ...emptySiteDictionary(),
      columns: [
        pcol("A", { types: { standard: "default" as const } }),
        pcol("B", { types: { working: "on" as const } }),
        pcol("Legacy"), // typeless — never touched
      ],
    };
    const cfg = {
      title: "",
      renditionPath: "",
      statusColors: {},
      columns: [
        { internal: "A", label: "", role: "", available: false, inDefault: false, termSetId: "" },
        { internal: "B", label: "", role: "", available: true, inDefault: true, termSetId: "" },
        { internal: "Legacy", label: "", role: "", available: true, inDefault: true, termSetId: "" },
      ],
    };
    const std = mirrorCellsToConfig(dict, "standard", cfg);
    expect(std.columns[0]).toMatchObject({ available: true, inDefault: true }); // default cell
    expect(std.columns[1]).toMatchObject({ available: false, inDefault: false }); // hidden for standard
    expect(std.columns[2]).toMatchObject({ available: true, inDefault: true }); // typeless untouched
    // revision reads the standard cells; template passes through whole
    expect(mirrorCellsToConfig(dict, "revision", cfg).columns[0].inDefault).toBe(true);
    expect(mirrorCellsToConfig(dict, "template", cfg)).toBe(cfg);
    // the input is not mutated (pure)
    expect(cfg.columns[0].available).toBe(false);
  });

  it("health names a library missing a column its type expects (S3)", async () => {
    const { dictionaryHealth, emptySiteDictionary } = await import("../docs/model");
    const dict = {
      ...emptySiteDictionary(),
      columns: [pcol("DMSStatus", { label: "Status", types: { standard: "default" as const } })],
    };
    const base = {
      dict,
      conflicts: [],
      choicesBy: new Map<string, string[]>(),
      carriers: new Map([["DMSStatus", ["Standards A"]]]),
    };
    const findings = dictionaryHealth({
      ...base,
      libraries: [
        { name: "Standards A", columns: [], libType: "standard" },
        { name: "Standards B", columns: [], libType: "standard" }, // missing it
        { name: "Working", columns: [], libType: "working" }, // not owed — hidden there
      ],
    });
    const hit = findings.find((f) => f.title.includes("missing where its type expects"));
    expect(hit?.detail).toContain("Standards B");
    expect(hit?.detail).not.toContain("Working");
    // every owing library carries it = no finding; no libType = skipped
    expect(
      dictionaryHealth({
        ...base,
        libraries: [{ name: "Standards A", columns: [], libType: "standard" }],
      }).some((f) => f.title.includes("missing where"))
    ).toBe(false);
    expect(
      dictionaryHealth({
        ...base,
        libraries: [{ name: "Standards B", columns: [] }],
      }).some((f) => f.title.includes("missing where"))
    ).toBe(false);
  });
  it("groups version history by major — drafts trail toward x+1 (O3)", async () => {
    const { groupVersionsByMajor } = await import("../docs/model");
    const v = (label: string, current = false) => ({ label, current });
    // the shipped shape: a published 2.0 with its 1.x trail, a 1.0
    // built from 0.x drafts
    const groups = groupVersionsByMajor([
      v("2.0", true),
      v("1.5"),
      v("1.4"),
      v("1.1"),
      v("1.0"),
      v("0.2"),
      v("0.1"),
    ]);
    expect(groups.map((g) => g.major)).toEqual([2, 1]);
    expect(groups[0].head?.label).toBe("2.0");
    expect(groups[0].current).toBe(true);
    expect(groups[0].drafts.map((d) => d.label)).toEqual(["1.5", "1.4", "1.1"]);
    expect(groups[1].head?.label).toBe("1.0");
    expect(groups[1].current).toBe(false);
    expect(groups[1].drafts.map((d) => d.label)).toEqual(["0.2", "0.1"]);
    // mid-cycle: the revision under way is an IN PROGRESS card (no
    // head yet) and wears the current pill via its draft
    const mid = groupVersionsByMajor([v("1.5", true), v("1.4"), v("1.0")]);
    expect(mid[0].head).toBeNull();
    expect(mid[0].major).toBe(2);
    expect(mid[0].current).toBe(true);
    expect(mid[1].head?.label).toBe("1.0");
    // unparseable labels are not versions; a lone major stands alone
    expect(groupVersionsByMajor([v("weird"), v("1.0", true)])).toHaveLength(1);
    expect(groupVersionsByMajor([])).toEqual([]);
  });

  it("under moderation a published minor is a fix, not a draft (Ben's trial doc)", async () => {
    const { groupVersionsByMajor } = await import("../docs/model");
    const v = (label: string, current: boolean, modStatus: number | null) => ({
      label,
      current,
      modStatus,
    });
    // the trial document exactly: an APPROVED v2.1 above v2.0 —
    // SharePoint flags BOTH current; the published minor must join
    // v2.0's card, which alone wears the current pill
    const groups = groupVersionsByMajor([
      v("2.1", true, 0),
      v("2.0", true, 0),
      v("1.20", false, 3),
      v("1.0", false, 0),
    ]);
    expect(groups.map((g) => g.major)).toEqual([2, 1]);
    expect(groups[0].head?.label).toBe("2.0");
    expect(groups[0].drafts.map((d) => d.label)).toEqual(["2.1", "1.20"]);
    expect(groups[0].current).toBe(true);
    expect(groups[1].current).toBe(false);
    expect(groups.filter((g) => g.current)).toHaveLength(1);
    // a PENDING minor above the major stays an in-progress card, and
    // the published major keeps the one current pill
    const pending = groupVersionsByMajor([
      v("2.1", true, 2),
      v("2.0", true, 0),
      v("1.0", false, 0),
    ]);
    expect(pending[0].head).toBeNull();
    expect(pending[0].drafts.map((d) => d.label)).toEqual(["2.1"]);
    expect(pending[0].current).toBe(false);
    expect(pending[1].head?.label).toBe("2.0");
    expect(pending[1].current).toBe(true);
    // without moderation, SharePoint's flag still yields exactly one
    const doubled = groupVersionsByMajor([v("2.1", true, null), v("2.0", true, null)]);
    expect(doubled.filter((g) => g.current)).toHaveLength(1);
    expect(doubled[0].head).toBeNull(); // the old rule: minors trail toward 3
  });
  it("the date model: cadence maps, months add, payloads round-trip", async () => {
    const {
      addMonthsYmd,
      cadenceForImportance,
      emptySiteDictionary,
      parseAppDocsConfig,
      serializeAppDocsConfig,
      emptyAppDocsConfig,
    } = await import("../docs/model");
    // month arithmetic clamps to the end of month, never rolls over
    expect(addMonthsYmd("2026-08-10", 18)).toBe("2028-02-10");
    expect(addMonthsYmd("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsYmd("2024-01-31", 1)).toBe("2024-02-29"); // leap
    expect(addMonthsYmd("2026-10-15", 3)).toBe("2027-01-15");
    expect(addMonthsYmd("garbage", 6)).toBe("");
    // the mapping answers by lowercased term id; unmapped is null
    const dict = { ...emptySiteDictionary(), cadence: { "t-high": 6 } };
    expect(cadenceForImportance(dict, "T-HIGH")).toBe(6);
    expect(cadenceForImportance(dict, "t-low")).toBeNull();
    expect(cadenceForImportance(emptySiteDictionary(), "t-high")).toBeNull();
    // sparse round-trip; garbage months are dropped, not kept broken
    const cfg = {
      ...emptyAppDocsConfig(),
      siteUrl: "https://x/sites/d",
      sites: {
        "https://x/sites/d": { ...emptySiteDictionary(), cadence: { "t-a": 24 } },
      },
    };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg));
    expect(back.sites["https://x/sites/d"].cadence).toEqual({ "t-a": 24 });
    const messy = parseAppDocsConfig(
      JSON.stringify({
        sites: { "https://x/sites/d": { cadence: { "t-a": "soon", "t-b": -3, "t-c": 9.7 } } },
      })
    );
    expect(messy.sites["https://x/sites/d"].cadence).toEqual({ "t-c": 9 });
  });
});

describe("orgRenames / termBindings in the docs config", () => {
  it("round-trip through the codec and drop rubbish", () => {
    const cfg = parseAppDocsConfig(JSON.stringify({ orgRenames: [{ from: ["A"], to: ["B"], at: "t" }, { from: [], to: ["x"] }], termBindings: { s1: { "a¦b": "id1", bad: 3 }, s2: {} } }));
    expect(cfg.orgRenames).toEqual([{ from: ["A"], to: ["B"], at: "t" }]);
    expect(cfg.termBindings).toEqual({ s1: { "a¦b": "id1" } });
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg));
    expect(back.orgRenames).toEqual(cfg.orgRenames);
    expect(back.termBindings).toEqual(cfg.termBindings);
  });
});

// ---- the cutover tools (term-store-proposal §7.1, 2026-10-12) ------------

describe("org sync plan — retired evidence and orphan ids", () => {
  const term = (id: string, ...labels: string[]) => ({ id, labels });
  it("stands a retired term (and what is under it) aside, and names orphans by id", () => {
    const app = [{ site: "Bell Bay", departments: [{ department: "Casting", areas: [] }] }];
    const terms = [term("a", "Bell Bay"), term("b", "Bell Bay", "Casting"), term("x", "Bell Bay", "Old dept"), term("y", "Bell Bay", "Old dept", "Old area"), term("z", "Bell Bay", "Stray")];
    const plan = orgSyncPlan(orgTreePaths(app), terms, 0, { retired: ["x"] });
    expect(plan.orphanTerms).toEqual([{ id: "z", labels: ["Bell Bay", "Stray"] }]);
    expect(plan.retiredTerms).toEqual([{ id: "x", labels: ["Bell Bay", "Old dept"] }]);
    expect(plan.creates).toEqual([]);
    expect(plan.matched).toBe(2);
  });
  it("turns a pairing (a binding the admin asserted) into an in-place rename, and the create drops out", () => {
    const app = [{ site: "Bell Bay", departments: [{ department: "Casthouse", areas: [] }, { department: "Anodes", areas: [] }] }];
    const terms = [term("a", "Bell Bay"), term("b", "Bell Bay", "Casting"), term("c", "Bell Bay", "Rodding")];
    const blind = orgSyncPlan(orgTreePaths(app), terms);
    expect(blind.creates.length).toBe(2);
    expect(blind.orphanTerms.map((t) => t.id).sort()).toEqual(["b", "c"]);
    // the pairing is exact; with one app node and one spare term left
    // under the parent, the planner's old one-to-one inference pairs
    // the rest — nothing is created, nothing is orphaned
    const paired = orgSyncPlan(orgTreePaths(app), terms, 0, { bindings: { "bell bay¦casthouse": "b" } });
    expect(paired.renames).toEqual([
      { id: "b", from: ["Bell Bay", "Casting"], to: ["Bell Bay", "Casthouse"] },
      { id: "c", from: ["Bell Bay", "Rodding"], to: ["Bell Bay", "Anodes"] },
    ]);
    expect(paired.creates).toEqual([]);
    expect(paired.orphanTerms).toEqual([]);
    // three strays against two creates: no inference, the admin decides
    const three = orgSyncPlan(orgTreePaths(app), [...terms, term("d", "Bell Bay", "Bake")], 0, { bindings: { "bell bay¦casthouse": "b" } });
    expect(three.creates).toEqual([["Bell Bay", "Anodes"]]);
    expect(three.orphanTerms.map((t) => t.id).sort()).toEqual(["c", "d"]);
  });
  it("round-trips retired terms through the config", () => {
    const cfg = { ...emptyAppDocsConfig(), retiredTerms: { set1: { t1: { label: "Old dept", at: "2026-10-12T00:00:00Z", how: "suffixed" as const } } } };
    const back = parseAppDocsConfig(serializeAppDocsConfig(cfg));
    expect(back.retiredTerms).toEqual(cfg.retiredTerms);
    const owed = { ...emptyAppDocsConfig(), orgSetCompanyLevel: true, termWritesOwed: { set1: { at: "2026-10-12T00:00:00Z", reason: "no rights", retire: [{ termId: "t2", label: "Old" }] } } };
    const back2 = parseAppDocsConfig(serializeAppDocsConfig(owed));
    expect(back2.orgSetCompanyLevel).toBe(true);
    expect(back2.termWritesOwed).toEqual(owed.termWritesOwed);
    expect(parseAppDocsConfig("{}").termWritesOwed).toEqual({});
  });
});

describe("orgSetShapeProblem (the company-level guard)", () => {
  const sites = ["Bell Bay", "Boyne"];
  const cos = ["Rio Tinto Aluminium"];
  it("refuses a site-level plan against a company-level set, and the reverse", () => {
    expect(orgSetShapeProblem(["Rio Tinto Aluminium"], sites, cos, 0)).toMatch(/starts at COMPANY level/);
    expect(orgSetShapeProblem(["Rio Tinto Aluminium"], sites, cos, 1)).toBe("");
    expect(orgSetShapeProblem(["Bell Bay", "Boyne"], sites, cos, 0)).toBe("");
    expect(orgSetShapeProblem(["Bell Bay", "Boyne"], sites, cos, 1)).toMatch(/untick/);
    // a company term the app calls something else is still "another
    // top-level term": the sites beside it are strays, not a reason to untick
    expect(orgSetShapeProblem(["RTA", "Test archive"], sites.concat("Test archive"), cos, 1)).toMatch(/beside "RTA"; remove the stray/);
    // sites created beside the company: the report offers the removal
    expect(orgSetShapeProblem(["Rio Tinto Aluminium", "Bell Bay"], sites, cos, 1)).toMatch(/beside "Rio Tinto Aluminium"; remove the stray/);
    // the same mixed top level with the box unticked is flagged too
    expect(orgSetShapeProblem(["Rio Tinto Aluminium", "Bell Bay"], sites, cos, 0)).toMatch(/starts at COMPANY level.*Bell Bay/);
    // an empty set has no shape yet; unknown labels are not judged
    expect(orgSetShapeProblem([], sites, cos, 0)).toBe("");
    // one top term that is no site: the company under another name
    expect(orgSetShapeProblem(["Something else"], sites, cos, 0)).toMatch(/not a site — if it is the company/);
    expect(orgSetShapeProblem(["Something else", "Bell Bay"], sites, cos, 0)).toBe("");
  });
});

describe("company-level org paths", () => {
  it("puts each company in front of its sites, once as a top-level path", () => {
    const tree = [
      { site: "Bell Bay", departments: [{ department: "Casting", areas: ["Line 1"] }] },
      { site: "Boyne", departments: [] },
      { site: "Academy", departments: [] },
      { site: "Loose", departments: [] },
    ];
    const siteCo = { "Bell Bay": "RTAL PacOps", Boyne: "RTAL PacOps", Academy: "Training" };
    expect(orgTreePathsWithCompany(tree, siteCo).map((p) => p.join(" › "))).toEqual([
      "RTAL PacOps",
      "RTAL PacOps › Bell Bay",
      "RTAL PacOps › Bell Bay › Casting",
      "RTAL PacOps › Bell Bay › Casting › Line 1",
      "RTAL PacOps › Boyne",
      "Training",
      "Training › Academy",
      "Loose",
    ]);
    expect(withCompany(["Bell Bay", "Casting"], siteCo)).toEqual(["RTAL PacOps", "Bell Bay", "Casting"]);
    expect(withCompany(["Loose"], siteCo)).toEqual(["Loose"]);
  });
  it("lets a hand-made top term be paired with a company create (siblings at the root)", () => {
    const paths = orgTreePathsWithCompany([{ site: "Bell Bay", departments: [] }, { site: "Academy", departments: [] }], { "Bell Bay": "RTAL PacOps", Academy: "Training" });
    const terms = [{ id: "p", labels: ["Pacific"] }, { id: "b", labels: ["Pacific", "Bell Bay"] }];
    const blind = orgSyncPlan(paths, terms, 0);
    // two companies missing, one spare top term: no inference, the admin decides
    expect(blind.creates.map((c) => c.join("/"))).toEqual(["RTAL PacOps", "Training", "RTAL PacOps/Bell Bay", "Training/Academy"]);
    expect(blind.orphanTerms.map((t) => t.id)).toEqual(["p", "b"]);
    const paired = orgSyncPlan(paths, terms, 0, { bindings: { "rtal pacops": "p" } });
    expect(paired.renames).toEqual([{ id: "p", from: ["Pacific"], to: ["RTAL PacOps"] }]);
    // Bell Bay under the renamed company matches by label; only Training is new
    expect(paired.matches.map((m) => m.id)).toEqual(["b"]);
    expect(paired.creates.map((c) => c.join("/"))).toEqual(["Training", "Training/Academy"]);
  });
});

describe("the ampersand (production's first sync, 2026-10-13)", () => {
  it("reads the store's ＆ as the app's & when matching, so nothing is recreated or renamed over it", () => {
    expect(pathKey(["RTAL PacOps", "Bauxite ＆ Alumina"])).toBe(pathKey(["rtal pacops", "Bauxite & Alumina"]));
    // dashes, NBSP and doubled spaces read as one label too
    expect(pathKey(["NOPS – Plant\u00A0＆  Rail"])).toBe(pathKey(["NOPS - Plant & Rail"]));
    expect(pathKey(["Amrun — Mining"])).toBe(pathKey(["Amrun - Mining"]));
    expect(pathKey(["Plant"])).not.toBe(pathKey(["Plant 2"]));
    const plan = orgSyncPlan([["Co"], ["Co", "Bauxite & Alumina"], ["Co", "Bauxite & Alumina", "Mine & Rail"]], [
      { id: "c", labels: ["Co"] },
      { id: "b", labels: ["Co", "Bauxite ＆ Alumina"] },
    ]);
    expect(plan.matched).toBe(2);
    expect(plan.renames).toEqual([]);
    expect(plan.creates).toEqual([["Co", "Bauxite & Alumina", "Mine & Rail"]]);
    expect(plan.orphanTerms).toEqual([]);
  });
});

// ---- issue 1 (2026-10-18 round): the role resolver and the unreadable review date
describe("libRoleInternal", () => {
  const cols = [
    { internal: "DMSOwner", role: "owner" },
    { internal: "ReviewBy", role: "nextReviewDate" },
    { internal: "Title", role: "" },
  ];
  it("resolves a library's own column, falls back when unmapped, and refuses an unknown role", () => {
    expect(libRoleInternal(cols, "nextReviewDate", "DMSNextReview")).toBe("ReviewBy");
    expect(libRoleInternal(cols, "status", "DMSStatus")).toBe("DMSStatus");
    expect(libRoleInternal(cols, "status")).toBe("");
    expect(() => libRoleInternal(cols, "review")).toThrow(/unknown column role/);
  });
});

describe("controlHealth — a review date the app cannot read", () => {
  it("reports it as unreadable, not missing", () => {
    const r = controlHealth(
      [
        { listId: "L", itemId: 1, name: "a", libName: "S", controlled: true, owner: "x", stage: "approved", org: "o", docType: "t", documentId: "1", reviewIso: "", reviewText: "12/09/2026", people: [], checkedOutTo: "", uniqueId: "", links: [], regulatorApproved: false },
        { listId: "L", itemId: 2, name: "b", libName: "S", controlled: true, owner: "x", stage: "approved", org: "o", docType: "t", documentId: "2", reviewIso: "", reviewText: "", people: [], checkedOutTo: "", uniqueId: "", links: [], regulatorApproved: false },
      ],
      { owner: true, status: true, org: true, docType: true, documentId: true, review: true, links: false, regulator: false },
      Date.parse("2026-10-19T00:00:00Z")
    );
    expect(r.issues.find((i) => i.key === "reviewUnreadable")?.docs.map((d) => d.itemId)).toEqual([1]);
    expect(r.issues.find((i) => i.key === "reviewMissing")?.docs.map((d) => d.itemId)).toEqual([2]);
  });
});

describe("management of change records (issue 10, 2026-10-19)", () => {
  it("round-trips the JSON list, drops empties and bad urls, and rejects legacy text", () => {
    const list = [{ ref: "MOC-123", url: "https://x/moc/123", title: "New hoist", date: "2026-10-01" }, { ref: "MOC-124", url: "", title: "", date: "" }];
    const raw = serializeMocRecords(list);
    expect(parseMocRecords(raw)).toEqual(list);
    expect(parseMocRecords('[{"ref":"","url":"ftp://bad"},{"ref":" MOC-9 ","url":"https://ok","date":"nope"}]')).toEqual([{ ref: "MOC-9", url: "https://ok", title: "", date: "" }]);
    expect(parseMocRecords("MOC-77 see the register")).toBeNull();
    expect(parseMocRecords("")).toBeNull();
  });
});

describe("the review gate (issue 4, 2026-10-19)", () => {
  it("names the reviewers who have not recorded Review complete since the latest submit", () => {
    const v = (comment: string, author = "") => ({ comment, author });
    const versions = [
      v("Review complete by Kat Stojakovic", "Stojakovic, Kat (RTA)"),
      v("Properties updated", "Dugre, Marie (RTA)"),
      v("Submitted for review", "Dugre, Marie (RTA)"),
      v("Review complete", "Lefebure, Christelle (RTA)"), // before the submit: does not count
      v("Submitted for review", "Dugre, Marie (RTA)"),
    ];
    expect(reviewsOutstanding(versions, ["Stojakovic, Kat (RTA)", "Lefebure, Christelle (RTA)"])).toEqual(["Lefebure, Christelle (RTA)"]);
    // the comment's own name counts when the editor expand was refused
    expect(reviewsOutstanding([v("Review complete by Sam Duncan"), v("Submitted for review")], ["Sam Duncan", "Kat"])).toEqual(["Kat"]);
    // no submit marker: every version counts
    expect(reviewsOutstanding([v("Review complete", "A")], ["A"])).toEqual([]);
    expect(reviewsOutstanding([], ["A"])).toEqual(["A"]);
  });
  it("offers Review complete to a named reviewer in review, and never to others", () => {
    const base = { isApprover: false, hasApprovers: false, hasReviewers: true, isOwner: false, isAdmin: false, isEditor: false, isRevisionEditor: false } as unknown as Parameters<typeof lifecycleCommandsFor>[1];
    expect(lifecycleCommandsFor("inReview", { ...base, isReviewer: true }).map((c) => c.key)).toEqual(["reviewComplete", "submitApproval", "requestRevision"]);
    expect(lifecycleCommandsFor("inReview", base).map((c) => c.key)).toEqual(["submitApproval", "requestRevision"]);
  });
});

describe("normaliseMocUrl", () => {
  it("keeps a full url, supplies https for a bare host, refuses non-links", () => {
    expect(normaliseMocUrl("https://x.sharepoint.com/sites/a")).toBe("https://x.sharepoint.com/sites/a");
    expect(normaliseMocUrl("x.sharepoint.com/sites/a")).toBe("https://x.sharepoint.com/sites/a");
    expect(normaliseMocUrl("MOC-123")).toBe("");
    expect(normaliseMocUrl("")).toBe("");
  });

  it("friendlySpError turns SharePoint's duplicate-name and required-properties refusals into the app's own sentences (2026-10-26 report 10)", async () => {
    const { friendlySpError } = await import("../docs/model");
    const dup = JSON.stringify({
      "odata.error": {
        code: "-2130575257, Microsoft.SharePoint.SPException",
        message: {
          lang: "en-US",
          value:
            "A file with the name Standards/ELLEN-007 Lifting plan.docx already exists. It was last modified by i:0#.f|membership|ellen@example.com on 24 Oct 2026 10:15:02 +1100.",
        },
      },
    });
    expect(friendlySpError(dup)).toBe(
      "A document named “ELLEN-007 Lifting plan.docx” already exists in this library — last modified by ellen@example.com on 24 Oct 2026 10:15:02 +1100. Rename it and try again."
    );
    expect(friendlySpError("You must fill out all required properties before checking in this document.")).toBe(
      "SharePoint requires properties this form did not collect — see the library's required columns."
    );
    // anything else passes through SharePoint's own sentence
    expect(friendlySpError("The file is not checked out.")).toBe("The file is not checked out.");
  });

});

describe("splitAddWrites — clear (features-plan-2026-10-29)", () => {
  it("writes an empty value per kind and ignores the payload", async () => {
    const { splitAddWrites } = await import("../docs/model");
    const { formValues, patch } = splitAddWrites([
      { internal: "DMSTitle", kind: "text", text: "ignored", clear: true },
      { internal: "DMSStatus", kind: "choice", clear: true },
      { internal: "DMSOrg", kind: "taxonomy", label: "Pechey", termId: "t1", clear: true },
      { internal: "DMSOwner", kind: "person", people: [{ email: "a@x.test", name: "A" }], clear: true },
      { internal: "DMSEffective", kind: "date", text: "2026-01-01", clear: true },
    ]);
    expect(formValues).toEqual([
      { FieldName: "DMSTitle", FieldValue: "" },
      { FieldName: "DMSStatus", FieldValue: "" },
      { FieldName: "DMSOrg", FieldValue: "" },
      { FieldName: "DMSOwner", FieldValue: "[]" },
    ]);
    expect(patch).toEqual({ DMSEffective: null });
  });
});

describe("a cancelled revision in the history (2026-11-23, report 5)", () => {
  const v = (label: string, comment: string, over: Record<string, unknown> = {}) => ({
    label,
    comment,
    current: false,
    modStatus: null as number | null,
    ...over,
  });

  it("missing words are filled from the file's version, then the approval comment", async () => {
    const { fillVersionComments } = await import("../docs/model");
    const out = fillVersionComments(
      [
        { ...v("4.0", ""), modComment: "Approved by forms" },
        { ...v("3.2", "own words"), modComment: "ignored" },
        { ...v("3.0", ""), modComment: "From the approval" },
        v("2.0", ""),
      ],
      new Map([
        ["4.0", "Revision cancelled — restored v3.0"],
        ["3.2", "never used"],
      ])
    );
    expect(out.map((x) => x.comment)).toEqual(["Revision cancelled — restored v3.0", "own words", "From the approval", ""]);
  });

  it("the restored major's card reads the cancel's words and marks the thrown-away drafts", async () => {
    const { groupVersionsByMajor, headReading } = await import("../docs/model");
    // newest first: v4.0 is the restore; 3.1–3.2 the cancelled revision
    const groups = groupVersionsByMajor([
      v("4.0", "Revision cancelled — restored v3.0", { current: true }),
      v("3.2", "second attempt"),
      v("3.1", "Revision started"),
      v("3.0", "Approved"),
    ]);
    const r = headReading(groups[0]);
    expect(r.words).toBe("Revision cancelled — restored v3.0");
    expect(r.cancel).toBe(true);
    expect(r.from).toBeNull();
    expect(r.cancelled.map((d) => d.label)).toEqual(["3.2", "3.1"]);
    // an ordinary major is untouched
    expect(headReading(groups[1])).toEqual({ words: "Approved", from: null, cancel: false, cancelled: [] });
  });

  it("under content approval the words can sit on the check-in under a bare major", async () => {
    const { groupVersionsByMajor, headReading } = await import("../docs/model");
    const groups = groupVersionsByMajor([
      v("4.0", "", { modStatus: 0, current: true }),
      v("3.3", "Revision cancelled — restored v3.0", { modStatus: 2 }),
      v("3.2", "half-done edit", { modStatus: 3 }),
      v("3.0", "Approved", { modStatus: 0 }),
    ]);
    const r = headReading(groups[0]);
    // the cancel's own words — never "published from" the abandoned draft
    expect(r.words).toBe("Revision cancelled — restored v3.0");
    expect(r.from).toBeNull();
    expect(r.cancelled.map((d) => d.label)).toEqual(["3.2"]);
  });

  it("a bare major that is no cancel still names the draft it was published from", async () => {
    const { groupVersionsByMajor, headReading } = await import("../docs/model");
    const groups = groupVersionsByMajor([v("2.0", ""), v("1.1", "Submitted for approval"), v("1.0", "first")]);
    const r = headReading(groups[0]);
    expect(r.words).toBe("");
    expect(r.from?.label).toBe("1.1");
    expect(r.cancelled).toEqual([]);
  });
});
