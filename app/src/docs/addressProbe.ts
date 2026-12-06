// The measuring step of the 2026-12-06 issue round (report 1): which
// way of making text safe in a SharePoint address carries a name and a
// comment through the connector exactly as typed.
//
// Run by the Settings write probe after its own steps. It works inside
// a folder of its own, made for the run and recycled after it, so the
// library is left as it was found and "what does the folder hold?" is
// a read of a dozen files, never a search of the library.
//
// Every question is asked the same way: do the thing with one rule,
// then read the truth back by a road that does not depend on the rule
// (the folder's own listing, or the file by its id). A request that is
// accepted proves nothing — only the name or the comment that arrived
// does.

import { spErrorText } from "./model";
import type { SpResult } from "./sp";
import {
  checkInFile,
  copyFileByPath,
  createFolder,
  moveFileByPath,
  recycleFolder,
  spRequest,
} from "./sp";
import type { AddressOutcome } from "./addressRules";
import {
  AWKWARD,
  AWKWARD_COMMENT,
  nameVerdict,
  ruleByKey,
  summariseOutcomes,
} from "./addressRules";

type Step = (name: string, ok: boolean, detail: string) => void;

const words = (r: SpResult): string => spErrorText(r.status).slice(0, 300) || "refused";

/** Today's rule, for the values this probe chooses itself (its folder,
 *  its plain file): they hold nothing awkward, so it is safe. */
const plain = (s: string): string => s.replace(/'/g, "''");

const JSON_BODY = { "Content-Type": "application/json;odata=nometadata" };

interface Held {
  name: string;
  id: string;
  url: string;
}

/**
 * Runs the measure. Never throws. `root` is the library's root folder,
 * server-relative; `stamp` is the write probe's own, so one run's files
 * are recognisable as one run's.
 */
export async function runAddressMeasure(
  site: string,
  root: string,
  stamp: string,
  step: Step
): Promise<void> {
  const outcomes: AddressOutcome[] = [];
  const record = (road: string, rule: string, title: string, ok: boolean, detail: string) => {
    outcomes.push({ road, rule, ok });
    step(title, ok, detail);
  };

  const folderUrl = `${root}/LeanBoard write probe ${stamp} names`;
  const folderAddr = `_api/web/GetFolderByServerRelativePath(decodedUrl='${plain(folderUrl)}')`;
  const origin = new URL(site).origin;
  const abs = (url: string) => `${origin}${url}`;
  const byId = (id: string) => `_api/web/GetFileById('${id}')`;
  const rules = (...keys: string[]) => keys.map(ruleByKey);

  /** What the probe folder really holds — the truth every name is
   *  judged against. */
  const listFiles = async (): Promise<Held[] | null> => {
    const r = await spRequest(site, "GET", `${folderAddr}/Files?$select=Name,UniqueId,ServerRelativeUrl`);
    if (!r.ok) return null;
    const rows = ((r.data ?? {}) as { value?: unknown }).value;
    return (Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []).map((f) => ({
      name: String(f.Name ?? ""),
      id: String(f.UniqueId ?? ""),
      url: String(f.ServerRelativeUrl ?? ""),
    }));
  };

  let made = false;
  try {
    const mk = await createFolder(site, folderUrl);
    step("Awkward text: a folder for the measure", mk.ok, mk.ok ? folderUrl : words(mk));
    if (!mk.ok) return;
    made = true;

    // ---- a name, created -------------------------------------------
    // Two calls make a file by name: the one the app uses today
    // (Files/add), and SharePoint's newer one, built for # and %
    // (Files/AddUsingPath). Then the body road the app's Rename uses.
    const attempts: { road: string; rule: string; tag: string; name: string; sent: SpResult }[] = [];
    for (const [road, call] of [
      ["add", (v: string) => `Files/add(url='${v}',overwrite=true)`],
      ["addPath", (v: string) => `Files/AddUsingPath(decodedurl='${v}',overwrite=true)`],
    ] as const) {
      for (const rule of rules("today", "1", "2")) {
        const tag = `${road}-${rule.key}`;
        const name = `${tag} ${AWKWARD}.txt`;
        const sent = await spRequest(site, "POST", `${folderAddr}/${call(rule.make(name))}`, {
          body: "LeanBoard write probe",
        });
        attempts.push({ road, rule: rule.key, tag, name, sent });
      }
    }
    // the plain file: the source of every copy and the bearer of every
    // comment, and first the subject of the rename
    const renameFrom = `${folderUrl}/rename plain.txt`;
    const renameName = `rename-body ${AWKWARD}.txt`;
    const seed = await spRequest(site, "POST", `${folderAddr}/Files/add(url='rename plain.txt',overwrite=true)`, {
      body: "LeanBoard write probe",
    });
    const moved = seed.ok
      ? await moveFileByPath(site, abs(renameFrom), abs(`${folderUrl}/${renameName}`))
      : seed;
    attempts.push({ road: "rename", rule: "body", tag: "rename-body", name: renameName, sent: moved });

    let files = await listFiles();
    if (files === null) {
      step("Awkward text: read the folder", false, "the folder could not be read — nothing below can be judged");
      return;
    }
    const roadWords: Record<string, string> = {
      add: "create a file (Files/add)",
      addPath: "create a file (Files/AddUsingPath)",
      rename: "rename a file (in the body, as Rename does)",
    };
    for (const a of attempts) {
      const v = a.sent.ok
        ? nameVerdict(a.name, a.tag, files.map((f) => f.name))
        : { ok: false, detail: words(a.sent) };
      const how = a.rule === "body" ? "" : ` — ${ruleByKey(a.rule).name}`;
      record(a.road, a.rule, `Awkward name: ${roadWords[a.road]}${how}`, v.ok, v.detail);
    }

    // ---- a name, opened --------------------------------------------
    // Any file that truly carries the awkward name will do: the
    // question is whether an address can find it.
    const target = files.find((f) => attempts.some((a) => a.name === f.name));
    if (target === undefined) {
      step(
        "Awkward name: open a file",
        false,
        "not measured — no road made a file with the awkward name"
      );
    } else {
      for (const rule of rules("today", "1", "1b", "2")) {
        const r = await spRequest(
          site,
          "GET",
          `_api/web/GetFileByServerRelativePath(decodedUrl='${rule.make(target.url)}')?$select=UniqueId`
        );
        const got = String(((r.data ?? {}) as { UniqueId?: unknown }).UniqueId ?? "");
        const ok = r.ok && got.toLowerCase() === target.id.toLowerCase();
        record(
          "open",
          rule.key,
          `Awkward name: open a file — ${rule.name}`,
          ok,
          ok ? "found" : r.ok ? "a different file answered" : words(r)
        );
      }
    }

    // ---- the plain file, checked in so it can be copied -------------
    const plainName = "plain.txt";
    const plainUrl = `${folderUrl}/${plainName}`;
    const plainAdd = await spRequest(site, "POST", `${folderAddr}/Files/add(url='${plainName}',overwrite=true)`, {
      body: "LeanBoard write probe",
    });
    const plainId = String(((plainAdd.data ?? {}) as { UniqueId?: unknown }).UniqueId ?? "");
    if (!plainAdd.ok || plainId === "") {
      step("Awkward text: a plain file to work on", false, plainAdd.ok ? "no id came back" : words(plainAdd));
      return;
    }
    /** 2 is "not checked out"; a library that requires check-out hands a
     *  new file back already held by its creator. */
    const heldNow = async (): Promise<boolean> => {
      const r = await spRequest(site, "GET", `${byId(plainId)}?$select=CheckOutType`);
      return r.ok && Number(((r.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2;
    };
    if (await heldNow()) await checkInFile(site, plainUrl, "LeanBoard write probe", false);

    // ---- a name, copied to -----------------------------------------
    const copies: { rule: string; tag: string; name: string; sent: SpResult }[] = [];
    for (const rule of rules("today", "1", "1b", "2")) {
      const tag = `copy-${rule.key}`;
      const name = `${tag} ${AWKWARD}.txt`;
      const sent = await spRequest(
        site,
        "POST",
        `${byId(plainId)}/copyto(strnewurl='${rule.make(`${folderUrl}/${name}`)}',boverwrite=false)`
      );
      copies.push({ rule: rule.key, tag, name, sent });
    }
    {
      const name = `copy-body ${AWKWARD}.txt`;
      const sent = await copyFileByPath(site, abs(plainUrl), abs(`${folderUrl}/${name}`));
      copies.push({ rule: "body", tag: "copy-body", name, sent });
    }
    files = (await listFiles()) ?? files;
    for (const c of copies) {
      const v = c.sent.ok
        ? nameVerdict(c.name, c.tag, files.map((f) => f.name))
        : { ok: false, detail: words(c.sent) };
      record(
        c.rule === "body" ? "copyBody" : "copy",
        c.rule === "body" ? "body" : c.rule,
        c.rule === "body"
          ? "Awkward name: copy to it (in the body, CopyFileByPath)"
          : `Awkward name: copy to it (copyto) — ${ruleByKey(c.rule).name}`,
        v.ok,
        v.detail
      );
    }

    // ---- a folder, created -----------------------------------------
    const folders: { road: string; rule: string; tag: string; name: string; sent: SpResult }[] = [];
    for (const [road, call] of [
      ["folder", (v: string) => `_api/web/folders/add('${v}')`],
      ["folderPath", (v: string) => `_api/web/Folders/AddUsingPath(decodedurl='${v}')`],
    ] as const) {
      for (const rule of rules("today", "1", "1b", "2")) {
        const tag = `${road}-${rule.key}`;
        const name = `${tag} ${AWKWARD}`;
        const sent = await spRequest(site, "POST", call(rule.make(`${folderUrl}/${name}`)));
        folders.push({ road, rule: rule.key, tag, name, sent });
      }
    }
    const sub = await spRequest(site, "GET", `${folderAddr}/Folders?$select=Name`);
    const subRows = ((sub.data ?? {}) as { value?: unknown }).value;
    const subNames = (Array.isArray(subRows) ? (subRows as Record<string, unknown>[]) : []).map((f) =>
      String(f.Name ?? "")
    );
    for (const f of folders) {
      const v = !f.sent.ok
        ? { ok: false, detail: words(f.sent) }
        : sub.ok
          ? nameVerdict(f.name, f.tag, subNames)
          : { ok: false, detail: "accepted, but the folder could not be read to check" };
      record(
        f.road,
        f.rule,
        `Awkward name: create a folder (${f.road === "folder" ? "folders/add" : "Folders/AddUsingPath"}) — ${ruleByKey(f.rule).name}`,
        v.ok,
        v.detail
      );
    }

    // ---- a comment --------------------------------------------------
    // The file is addressed by its id, so only the comment is under
    // test. Each attempt writes its own comment: a comment left by the
    // attempt before can never pass for this one.
    const commentRuns: { key: string; title: string; send: (c: string) => Promise<SpResult> }[] = [
      ...rules("today", "1", "2").map((rule) => ({
        key: rule.key,
        title: `Awkward comment: check in — ${rule.name}`,
        send: (c: string) =>
          spRequest(site, "POST", `${byId(plainId)}/CheckIn(comment='${rule.make(c)}',checkintype=0)`),
      })),
      {
        key: "body",
        title: "Awkward comment: check in — the comment in the body",
        send: (c: string) =>
          spRequest(site, "POST", `${byId(plainId)}/CheckIn`, {
            headers: JSON_BODY,
            body: JSON.stringify({ comment: c, checkInType: 0 }),
          }),
      },
    ];
    for (const run of commentRuns) {
      const comment = `${AWKWARD_COMMENT} [${run.key}]`;
      if (!(await heldNow())) {
        const out = await spRequest(site, "POST", `${byId(plainId)}/CheckOut()`);
        if (!out.ok) {
          record("comment", run.key, run.title, false, `could not check out first: ${words(out)}`);
          continue;
        }
      }
      const cin = await run.send(comment);
      if (!cin.ok) {
        record("comment", run.key, run.title, false, words(cin));
        continue;
      }
      const back = await spRequest(site, "GET", `${byId(plainId)}?$select=CheckInComment`);
      const got = String(((back.data ?? {}) as { CheckInComment?: unknown }).CheckInComment ?? "");
      record(
        "comment",
        run.key,
        run.title,
        back.ok && got === comment,
        !back.ok
          ? `checked in, but the comment could not be read back: ${words(back)}`
          : got === comment
            ? "arrived as typed"
            : `arrived changed, as “${got}”`
      );
    }

    step("Awkward text: summary", true, summariseOutcomes(outcomes));
  } catch (e) {
    step("Awkward text: the measure stopped", false, String(e).slice(0, 300));
    if (outcomes.length > 0) step("Awkward text: summary so far", true, summariseOutcomes(outcomes));
  } finally {
    if (made) {
      // the folder takes everything in it; a file still checked out can
      // refuse that, so release the plain file's hold and try once more
      let gone = await recycleFolder(site, folderUrl);
      if (!gone.ok) {
        const left = (await listFiles()) ?? [];
        for (const f of left) {
          await spRequest(site, "POST", `${byId(f.id)}/UndoCheckOut()`);
          await spRequest(site, "POST", `${byId(f.id)}/recycle()`);
        }
        gone = await recycleFolder(site, folderUrl);
      }
      step(
        "Awkward text: clean up",
        gone.ok,
        gone.ok ? "the measure's folder recycled" : `the folder was NOT recycled — remove “${folderUrl}” by hand: ${words(gone)}`
      );
    }
  }
}
