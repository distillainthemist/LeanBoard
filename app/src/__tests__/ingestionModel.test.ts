// Document ingestion's pure parts (ingestionModel.ts, 2026-10-08).
import { describe, expect, it } from "vitest";
import { closedTasksForPanel } from "../docs/ingestionModel";
import { blanksToFill, canSeeTask, isOwnTask, splitOwnTasks, compareByFolderThenName, dirOf, duplicateNames, folderGroups, folderLabel, ingestComment, labelsOutsideRoot, latestByFile, logSummary, missingFor, rowFromTask, siteTermRoots, subFolderOf, subtreeUnder, taskFolderName, taskFromRow, tasksForPanel, IngestionTask } from "../docs/ingestionModel";

const modelOf = () => ({ taskFromRow, rowFromTask, siteTermRoots, subtreeUnder, labelsOutsideRoot });

const task = (over: Partial<IngestionTask> = {}): IngestionTask => ({
  rowId: "r1", name: "Legacy SOPs", siteUrl: "https://x.sharepoint.com/sites/Dev", sourceListId: "src", folder: "/sites/Dev/Ingest/Legacy SOPs", destListId: "dst",
  status: "open", assignees: [{ email: "ann@x.test", name: "Ann" }], defaults: [], log: [], createdByEmail: "ben@x.test", createdByName: "Ben", createdAt: "2026-10-08T01:00:00Z", closedAt: "", site: "", ...over,
});

describe("taskFromRow / rowFromTask", () => {
  it("round-trips through the row shape and tolerates rubbish JSON", () => {
    const t = task({ defaults: [{ internal: "DMSOrganisation", kind: "taxonomy", label: "Pechey", termId: "t1" }], log: [{ file: "a.pdf", outcome: "moved", detail: "/sites/Dev/Std/a.pdf", at: "2026-10-08T02:00:00Z", by: "Ben" }] });
    const back = taskFromRow({ ...rowFromTask(t), ben_ltkingestiontaskid: "r1" });
    expect(back).toEqual(t);
    const bad = taskFromRow({ ben_name: "x", ben_assigneesjson: "{not json", ben_logjson: "[1,2]", ben_status: "weird", ben_sourcelistid: "ABC" });
    expect(bad.assignees).toEqual([]);
    expect(bad.log).toEqual([]);
    expect(bad.status).toBe("open");
    expect(bad.sourceListId).toBe("abc");
  });
});

describe("taskFolderName", () => {
  it("strips the characters SharePoint refuses", () => {
    expect(taskFolderName('  Q3: "legacy" / SOPs?  ')).toBe("Q3 legacy SOPs");
  });
});

describe("canSeeTask / tasksForPanel", () => {
  it("shows a task to its assignees, its creator and every controller; hides closed ones", () => {
    const t = task();
    expect(canSeeTask(t, "ANN@x.test", false)).toBe(true);
    expect(canSeeTask(t, "ben@x.test", false)).toBe(true);
    expect(canSeeTask(t, "sam@x.test", false)).toBe(false);
    expect(canSeeTask(t, "sam@x.test", true)).toBe(true);
    expect(canSeeTask(t, "", false)).toBe(false);
    const list = tasksForPanel([task({ rowId: "old", createdAt: "2026-01-01" }), task({ rowId: "closed", status: "closed" }), task({ rowId: "new", createdAt: "2026-10-08" })], "ann@x.test", false);
    expect(list.map((x) => x.rowId)).toEqual(["new", "old"]);
  });
  it("lists the closed tasks a viewer may re-read, most recently ended first", () => {
    const all = [
      task({ rowId: "open" }),
      task({ rowId: "c-old", status: "closed", closedAt: "2026-10-01T00:00:00Z" }),
      task({ rowId: "c-new", status: "closed", closedAt: "2026-11-20T00:00:00Z" }),
      task({ rowId: "c-other", status: "closed", closedAt: "2026-11-21T00:00:00Z", assignees: [], createdByEmail: "zed@x.test" }),
    ];
    expect(closedTasksForPanel(all, "ann@x.test", false).map((x) => x.rowId)).toEqual(["c-new", "c-old"]);
    // a controller re-reads every one
    expect(closedTasksForPanel(all, "sam@x.test", true).map((x) => x.rowId)).toEqual(["c-other", "c-new", "c-old"]);
    expect(closedTasksForPanel(all, "", false)).toEqual([]);
  });
});

describe("missingFor / blanksToFill", () => {
  it("names the blank required columns and fills only blanks from defaults", () => {
    const req = [{ internal: "DMSOwner", label: "Owner" }, { internal: "DMSDocType", label: "Document type" }];
    expect(missingFor({ DMSOwner: "Ann" }, req)).toEqual(["Document type"]);
    expect(missingFor({ DMSOwner: "Ann", DMSDocType: "SOP" }, req)).toEqual([]);
    const org = { internal: "DMSOrganisation", kind: "taxonomy" as const, label: "Pechey", termId: "t1" };
    const type = { internal: "DMSDocType", kind: "choice" as const, text: "Policy" };
    expect(blanksToFill({ DMSOrganisation: "", DMSDocType: "SOP" }, [org, type])).toEqual([org]);
  });
});

describe("log helpers", () => {
  it("summarises and keeps the latest outcome per file", () => {
    const log = [
      { file: "a.pdf", outcome: "refused" as const, detail: "Owner missing", at: "1", by: "Ben" },
      { file: "b.pdf", outcome: "moved" as const, detail: "/x/b.pdf", at: "2", by: "Ben" },
      { file: "a.pdf", outcome: "moved" as const, detail: "/x/a.pdf", at: "3", by: "Ben" },
    ];
    expect(logSummary(log)).toBe("2 moved · 1 refused");
    expect(logSummary([])).toBe("");
    expect(latestByFile(log).get("a.pdf")?.outcome).toBe("moved");
    expect(ingestComment("Legacy SOPs", "Ben")).toBe('Ingested — task "Legacy SOPs" by Ben');
  });
});

describe("a task constrained to a site (2026-10-29)", () => {
  const org = [
    { id: "co", labels: ["Pechey"] },
    { id: "bb", labels: ["Pechey", "Bell Bay"] },
    { id: "bb-ops", labels: ["Pechey", "Bell Bay", "Operations"] },
    { id: "bb-ops-cast", labels: ["Pechey", "Bell Bay", "Operations", "Casting"] },
    { id: "by", labels: ["Pechey", "Boyne"] },
    { id: "by-bb", labels: ["Pechey", "Boyne", "Bell Bay"] },
  ];
  it("round-trips the site on the row; blank = any site", () => {
    const { taskFromRow, rowFromTask } = modelOf();
    expect(taskFromRow({ ben_site: " Bell Bay " }).site).toBe("Bell Bay");
    expect(taskFromRow({}).site).toBe("");
    expect(rowFromTask({ ...taskFromRow({}), site: "Boyne" }).ben_site).toBe("Boyne");
  });
  it("finds the site's roots: the shallowest label match and the process root", () => {
    const { siteTermRoots } = modelOf();
    expect(siteTermRoots("bell bay", { orgUnit: "DMSOrg", processArea: "DMSProc" }, org, "t-root")).toEqual({ DMSOrg: "bb", DMSProc: "t-root" });
    expect(siteTermRoots("Nowhere", { orgUnit: "DMSOrg", processArea: "DMSProc" }, org, "")).toEqual({});
    // the process root by the set's own top-level term when the node is unbound, and a binding that is not in the set gives way to the label
    const proc = [{ id: "p-bb", labels: ["Bell Bay"] }, { id: "p-bb-c", labels: ["Bell Bay", "Casting"] }, { id: "p-by", labels: ["Boyne"] }];
    expect(siteTermRoots("Bell Bay", { orgUnit: "", processArea: "DMSProc" }, [], "", proc)).toEqual({ DMSProc: "p-bb" });
    expect(siteTermRoots("Bell Bay", { orgUnit: "", processArea: "DMSProc" }, [], "p-bb", proc)).toEqual({ DMSProc: "p-bb" });
    expect(siteTermRoots("Bell Bay", { orgUnit: "", processArea: "DMSProc" }, [], "stale", proc)).toEqual({ DMSProc: "p-bb" });
    expect(siteTermRoots("Kurri", { orgUnit: "", processArea: "DMSProc" }, [], "", proc)).toEqual({});
    expect(siteTermRoots("", { orgUnit: "DMSOrg", processArea: "" }, org, "t")).toEqual({});
  });
  it("rebases the subtree so the root is the one top-level node", () => {
    const { subtreeUnder } = modelOf();
    expect(subtreeUnder(org, "bb").map((n) => n.labels.join(" › "))).toEqual(["Bell Bay", "Bell Bay › Operations", "Bell Bay › Operations › Casting"]);
    expect(subtreeUnder(org, "nope")).toBe(org);
  });
  it("names the labels outside the root; unknown labels are left alone", () => {
    const { labelsOutsideRoot } = modelOf();
    expect(labelsOutsideRoot("Boyne; Operations", org, "bb")).toEqual(["Boyne"]);
    expect(labelsOutsideRoot("Bell Bay", org, "bb")).toEqual([]); // the Boyne department of that name does not count against it
    expect(labelsOutsideRoot("Mystery", org, "bb")).toEqual([]);
    expect(labelsOutsideRoot("Boyne", org, "nope")).toEqual([]);
  });
});

describe("sub-folders in a task (2026-11-01)", () => {
  const F = "/sites/Dev/Ingest/Legacy SOPs";
  const file = (uniqueId: string, serverUrl: string) => ({ uniqueId, serverUrl, name: serverUrl.slice(serverUrl.lastIndexOf("/") + 1) });
  it("reads the path under the task folder, blank at the root or outside", () => {
    expect(subFolderOf(`${F}/Policies/2024/Fatigue.pdf`, F)).toBe("Policies/2024");
    expect(subFolderOf(`${F}/Fatigue.pdf`, F)).toBe("");
    expect(subFolderOf(`${F}/Fatigue.pdf`, `${F}/`)).toBe("");
    expect(subFolderOf("/sites/Dev/Other/x.pdf", F)).toBe("");
    expect(subFolderOf(`${F}2/x.pdf`, F)).toBe(""); // a sibling folder with the same prefix
    expect(dirOf(`${F}/Policies/x.pdf`)).toBe(`${F}/Policies`);
    expect(dirOf("x.pdf")).toBe("");
    expect(folderLabel("")).toBe("Task folder");
    expect(folderLabel("Policies/2024")).toBe("Policies › 2024");
  });
  it("marks every file that shares a name, case-blind", () => {
    const d = duplicateNames([file("a", `${F}/Policies/Fatigue.pdf`), file("b", `${F}/Archive/fatigue.PDF`), file("c", `${F}/Fatigue v2.pdf`)]);
    expect([...d].sort()).toEqual(["a", "b"]);
    expect(duplicateNames([]).size).toBe(0);
  });
  it("groups by folder in order, the root first, and sorts folder then name", () => {
    const files = [file("1", `${F}/Policies/B.pdf`), file("2", `${F}/Z.pdf`), file("3", `${F}/Archive/2019/A.pdf`), file("4", `${F}/Policies/A.pdf`), file("5", `${F}/A.pdf`)];
    const sorted = [...files].sort((a, b) => compareByFolderThenName(a, b, F));
    expect(sorted.map((f) => f.uniqueId)).toEqual(["5", "2", "3", "4", "1"]);
    const g = folderGroups(sorted, F);
    expect(g.map((x) => [x.label, x.items.map((f) => f.name)])).toEqual([
      ["Task folder", ["A.pdf", "Z.pdf"]],
      ["Archive › 2019", ["A.pdf"]],
      ["Policies", ["A.pdf", "B.pdf"]],
    ]);
    // a tree without root files has no root group
    expect(folderGroups([file("1", `${F}/P/x.pdf`)], F).map((x) => x.path)).toEqual(["P"]);
  });
});

// Issue review 2026-12-24, issue 11: a controller sees every task, and
// read through tasks, and a count, that were other controllers'.
describe("a controller's own tasks, and the others", () => {
  const mine = task({ rowId: "made", createdByEmail: "eb@x.test", assignees: [] });
  const given = task({ rowId: "given", createdByEmail: "zed@x.test", assignees: [{ email: "EB@x.test", name: "EB" }] });
  const theirs = task({ rowId: "theirs", createdByEmail: "zed@x.test", assignees: [{ email: "kim@x.test", name: "Kim" }] });
  it("her own are what she made or is assigned to, by whichever address she is known", () => {
    expect(isOwnTask(mine, "eb@x.test")).toBe(true);
    expect(isOwnTask(given, "eb@x.test")).toBe(true);
    expect(isOwnTask(theirs, "eb@x.test")).toBe(false);
    expect(isOwnTask(mine, "")).toBe(false);
  });
  it("the panel's list is split, each part in the order it came", () => {
    const got = splitOwnTasks(tasksForPanel([theirs, mine, given], "eb@x.test", true), "eb@x.test");
    expect(got.own.map((t) => t.rowId).sort()).toEqual(["given", "made"]);
    expect(got.others.map((t) => t.rowId)).toEqual(["theirs"]);
  });
  it("every controller still SEES every task: the rule itself is not changed", () => {
    expect(canSeeTask(theirs, "eb@x.test", true)).toBe(true);
    expect(tasksForPanel([theirs, mine, given], "eb@x.test", true)).toHaveLength(3);
  });
  it("for anyone who is not a controller every task they see is their own", () => {
    const seen = tasksForPanel([theirs, mine, given], "eb@x.test", false);
    expect(splitOwnTasks(seen, "eb@x.test").others).toEqual([]);
    expect(seen).toHaveLength(2);
  });
});
