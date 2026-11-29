// "Is this me" where addresses are compared (issue review 2026-11-29,
// cluster A): a person whose MAIL address differs from their SIGN-IN
// name is recognised wherever the app compares addresses — and a Teams
// refusal reads in words.

import { afterEach, describe, expect, it } from "vitest";
import { setIdentity } from "../identity";
import { flagAudience, flagOwners, flagsForTasks, DocFlag } from "../docs/docFlagsModel";
import { canSeeTask, IngestionTask } from "../docs/ingestionModel";
import { chatFailureWords, teamsFailureWords, withoutSelf } from "../docs/notifyModel";
import { parseRenderPage } from "../docs/rows";
import { taskInSite } from "../docs/siteScope";

const UPN = "mshort@example.com";
const MAIL = "morgan.short@example.com";
const other = { name: "Kim Lowe", email: "kim.lowe@example.com" };
const meByMail = { name: "Short, Morgan", email: "Morgan.Short@example.com" };

afterEach(() => setIdentity(""));

describe("with the person's mail address known", () => {
  it("a document row names them by mail address and reads as their sign-in name", () => {
    setIdentity(UPN, [MAIL]);
    const rows = parseRenderPage(
      {
        Row: [
          {
            ID: "7",
            FileLeafRef: "Doc.pdf",
            FileRef: "/sites/x/lib/Doc.pdf",
            UniqueId: "{AAAA}",
            Owner: [{ title: "Short, Morgan", email: "Morgan.Short@example.com" }, { title: "Kim Lowe", email: "Kim.Lowe@example.com" }],
            CheckoutUser: [{ title: "Short, Morgan", email: "Morgan.Short@example.com" }],
          },
        ],
      },
      "l1"
    ).rows;
    expect(rows[0].values["Owner#email"]).toBe(`${UPN};kim.lowe@example.com`);
    expect(rows[0].values["Owner#email"].split(";").includes(UPN)).toBe(true); // "am I the owner"
    expect(rows[0].checkoutEmail).toBe(UPN); // "checked out by me"
  });

  it("they are never their own recipient, by either address", () => {
    setIdentity(UPN, [MAIL]);
    expect(withoutSelf([meByMail, other], UPN)).toEqual([other]);
    expect(flagOwners([meByMail, other], UPN)).toEqual([other]);
    // the owner flags their own document: the controllers hear, less the flagger
    const a = flagAudience([meByMail], [other, meByMail], UPN);
    expect(a.recipients).toEqual([other]);
    expect(a.label).toContain("You are the owner");
  });

  it("their flags and their tasks are theirs", () => {
    setIdentity(UPN, [MAIL]);
    const flag = { id: "f", status: "open", flaggedAt: "2026-11-01" } as DocFlag;
    expect(flagsForTasks([flag], { myEmail: UPN, isController: false, ownerEmailsOf: () => ["Morgan.Short@example.com"] })).toEqual([flag]);
    const task = { createdByEmail: "kim.lowe@example.com", assignees: [{ email: MAIL }], site: "Weipa", status: "open" } as unknown as IngestionTask;
    expect(canSeeTask(task, UPN, false)).toBe(true);
    expect(taskInSite(task, "Bell Bay", UPN)).toBe(true);
  });
});

describe("with only the sign-in name known (as before)", () => {
  it("nothing changes for a person whose two addresses are the same", () => {
    setIdentity("kim.lowe@example.com");
    expect(withoutSelf([other, meByMail], "kim.lowe@example.com")).toEqual([meByMail]);
    const task = { createdByEmail: "x@example.com", assignees: [{ email: MAIL }], site: "Weipa", status: "open" } as unknown as IngestionTask;
    expect(canSeeTask(task, "kim.lowe@example.com", false)).toBe(false);
    expect(taskInSite(task, "Bell Bay", "kim.lowe@example.com")).toBe(false);
  });
});

describe("a Teams refusal, in words", () => {
  const RAW = `{"error":{"code":"BadRequest","message":"\\u0027user@odata.bind\\u0027 field is missing in the request.","innerError":{"date":"2026-11-26T06:10:29","request-id":"100df742-d0c3-4028-a280-cfcce150dc9f","client-request-id":"100df742-d0c3-4028-a280-cfcce150dc9f"}}}`;

  it("says who could not be found when that is known", () => {
    expect(chatFailureWords(RAW, ["Short, Morgan"])).toBe("Teams could not find Short, Morgan. Send by email instead.");
    expect(chatFailureWords(RAW, ["A", "B", "C"])).toBe("Teams could not find A, B and C. Send by email instead.");
  });

  it("never shows the raw reply", () => {
    for (const raw of [RAW, "Duplicate chat members is specified in the request.", `{"error":{"code":"429","message":"Too many requests"}}`, `{"error":{"code":"Forbidden","message":"Insufficient privileges"}}`, `{"error":{"code":"Gone","message":"The \\"chat\\" is no longer there."}}`, ""]) {
      const words = chatFailureWords(raw, []);
      expect(words).not.toMatch(/[{}]|request-id|innerError/);
      expect(words.length).toBeLessThan(240);
    }
    expect(teamsFailureWords(RAW)).toContain("could not find one of the people");
    expect(teamsFailureWords("Duplicate chat members is specified")).toBe("Teams does not open a chat with yourself.");
    expect(teamsFailureWords(`{"error":{"code":"429","message":"Too many requests"}}`)).toContain("Teams is busy");
    expect(teamsFailureWords(`{"error":{"code":"Gone","message":"The chat is no longer there."}}`)).toBe("Teams did not accept it (The chat is no longer there.). Send by email instead.");
    expect(teamsFailureWords("")).toBe("Teams did not accept it. Send by email instead.");
  });
});
