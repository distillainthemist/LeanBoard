// The awkward-text measure of the Settings write probe (issue review
// 2026-12-06, issue 1): does a name and a comment holding # % & + ? an
// apostrophe and an accent travel every road the app uses, and arrive
// exactly as typed?
//
// Its first run tried four ways of making text safe and chose the rule
// (`spAddr`, shared/sp/address.ts). Now it runs the app's OWN functions
// with that rule, so a tenant — production after an install — can show
// in one click that names and comments are safe there too.
//
// It works inside a folder of its own, made for the run and recycled
// after it. Every question is asked the same way: do the thing, then
// read the truth back by a road that does not depend on it (the
// folder's own listing, or the file by its id). A request that is
// accepted proves nothing — only the name or the comment that arrived
// does.

import { spErrorText } from "./model";
import type { SpResult } from "./sp";
import {
  addFile,
  checkInFile,
  checkOutFile,
  connectorCreateFileBinary,
  connectorFileIdFor,
  connectorGetFileMetadata,
  copyFileTo,
  createFolder,
  fetchFileInfo,
  moveFileByPath,
  recycleFolder,
  siteRelativePath,
  spRequest,
} from "./sp";
import { spAddr } from "../../../shared/sp/address";
import type { AddressOutcome } from "./addressMeasure";
import { AWKWARD, AWKWARD_COMMENT, nameVerdict, summariseOutcomes, uploadVerdict } from "./addressMeasure";

type Step = (name: string, ok: boolean, detail: string) => void;

const words = (r: SpResult): string => spErrorText(r.status).slice(0, 300) || "refused";
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

interface Held {
  name: string;
  id: string;
  url: string;
  created: string;
  /** 2 = not checked out. */
  checkOut: number;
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
  const record = (road: string, title: string, ok: boolean, detail: string) => {
    outcomes.push({ road, ok });
    step(title, ok, detail);
  };

  const folderUrl = `${root}/LeanBoard write probe ${stamp} names`;
  const folderAddr = `_api/web/GetFolderByServerRelativePath(decodedUrl='${spAddr(folderUrl)}')`;
  const origin = new URL(site).origin;
  const abs = (url: string) => `${origin}${url}`;
  const byId = (id: string) => `_api/web/GetFileById('${id}')`;

  /** What the probe folder really holds — the truth every name is
   *  judged against. */
  const listFiles = async (): Promise<Held[] | null> => {
    const r = await spRequest(
      site,
      "GET",
      `${folderAddr}/Files?$select=Name,UniqueId,ServerRelativeUrl,TimeCreated,CheckOutType`
    );
    if (!r.ok) return null;
    const rows = ((r.data ?? {}) as { value?: unknown }).value;
    return (Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []).map((f) => ({
      name: String(f.Name ?? ""),
      id: String(f.UniqueId ?? ""),
      url: String(f.ServerRelativeUrl ?? ""),
      created: String(f.TimeCreated ?? ""),
      checkOut: Number(f.CheckOutType ?? 2),
    }));
  };
  const names = (files: Held[]) => files.map((f) => f.name);

  let made = false;
  try {
    const mk = await createFolder(site, folderUrl);
    step("Awkward text: a folder for the measure", mk.ok, mk.ok ? folderUrl : words(mk));
    if (!mk.ok) return;
    made = true;

    // ---- the plain file: the source of the copies -------------------
    const plainUrl = `${folderUrl}/plain.txt`;
    const plainAdd = await addFile(site, folderUrl, "plain.txt", "LeanBoard write probe");
    if (!plainAdd.ok) {
      step("Awkward text: a plain file to work on", false, words(plainAdd));
      return;
    }
    // a library that requires check-out hands a new file back already
    // held by its creator; a copy wants a checked-in source
    const plainInfo = await fetchFileInfo(site, plainUrl);
    if (Number(((plainInfo.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2) {
      await checkInFile(site, plainUrl, "LeanBoard write probe", false);
    }

    // ---- a name, created and renamed --------------------------------
    const createName = `create ${AWKWARD}.txt`;
    const created = await addFile(site, folderUrl, createName, "LeanBoard write probe");

    const renameName = `rename ${AWKWARD}.txt`;
    const seed = await addFile(site, folderUrl, "to rename.txt", "LeanBoard write probe");
    const moved = seed.ok
      ? await moveFileByPath(site, abs(`${folderUrl}/to rename.txt`), abs(`${folderUrl}/${renameName}`))
      : seed;

    let files = await listFiles();
    if (files === null) {
      step("Awkward text: read the folder", false, "the folder could not be read — nothing below can be judged");
      return;
    }
    {
      const v = created.ok ? nameVerdict(createName, "create", names(files)) : { ok: false, detail: words(created) };
      record("create", "Awkward name: create a file", v.ok, v.detail);
    }
    {
      const v = moved.ok ? nameVerdict(renameName, "rename", names(files)) : { ok: false, detail: words(moved) };
      record("rename", "Awkward name: rename a file", v.ok, v.detail);
    }

    // ---- a name, opened ----------------------------------------------
    const target = files.find((f) => f.name === createName || f.name === renameName);
    if (target === undefined) {
      record("open", "Awkward name: open a file", false, "not measured — no road made a file with the awkward name");
    } else {
      const r = await fetchFileInfo(site, target.url);
      const got = String(((r.data ?? {}) as { Name?: unknown }).Name ?? "");
      record(
        "open",
        "Awkward name: open a file",
        r.ok && got === target.name,
        r.ok ? (got === target.name ? "found" : `a different file answered: “${got}”`) : words(r)
      );
    }

    // ---- a name, copied to (the template road) ------------------------
    // a second's gap, so "the copy's Created is its own" can be told
    // from "it kept the source's"
    await pause(1500);
    const copyName = `copy ${AWKWARD}.txt`;
    const copied = await copyFileTo(site, plainUrl, `${folderUrl}/${copyName}`);
    // the older call, for comparison only: is a template copy the same
    // kind of new document it was before 2026-12-06?
    const oldCopy = await spRequest(
      site,
      "POST",
      // address-gate: ok — the retired call, measured against the new road, with a plain name
      `${byId(files.find((f) => f.name === "plain.txt")?.id ?? "")}/copyto(strnewurl='${spAddr(`${folderUrl}/copy-old.txt`)}',boverwrite=false)`
    );
    files = (await listFiles()) ?? files;
    {
      const v = copied.ok ? nameVerdict(copyName, "copy", names(files)) : { ok: false, detail: words(copied) };
      record("copy", "Awkward name: copy to it (the template road)", v.ok, v.detail);
    }
    const source = files.find((f) => f.name === "plain.txt");
    const describe = (f: Held | undefined): string =>
      f === undefined || source === undefined
        ? "not made"
        : `Created is ${f.created === source.created ? "the SOURCE's" : "its own"}; it lands ${f.checkOut === 2 ? "checked in" : "checked out"}`;
    const newCopy = files.find((f) => f.name === copyName);
    const legacy = files.find((f) => f.name === "copy-old.txt");
    step("A template copy, as the app makes it now", newCopy !== undefined, describe(newCopy));
    step(
      "A template copy, as the app made it before",
      true,
      oldCopy.ok ? describe(legacy) : `the older call was refused: ${words(oldCopy)}`
    );

    // ---- a folder, created — and created again -------------------------
    const subName = `folder ${AWKWARD}`;
    const subUrl = `${folderUrl}/${subName}`;
    const sub = await createFolder(site, subUrl);
    const subList = await spRequest(site, "GET", `${folderAddr}/Folders?$select=Name`);
    const subRows = ((subList.data ?? {}) as { value?: unknown }).value;
    const subNames = (Array.isArray(subRows) ? (subRows as Record<string, unknown>[]) : []).map((f) =>
      String(f.Name ?? "")
    );
    {
      const v = !sub.ok
        ? { ok: false, detail: words(sub) }
        : subList.ok
          ? nameVerdict(subName, "folder", subNames)
          : { ok: false, detail: "accepted, but the folder could not be read to check" };
      record("folder", "Awkward name: create a folder", v.ok, v.detail);
    }
    const again = await createFolder(site, subUrl);
    record(
      "folderAgain",
      "Create a folder that is already there",
      again.ok,
      again.ok ? "a clean success, as ingestion relies on" : words(again)
    );

    // ---- a comment, on the awkward name --------------------------------
    // The whole reported fault in one step: a document with a # in its
    // name, checked in with a comment holding a # and a ?.
    const bearer = target ?? source;
    if (bearer === undefined) {
      record("comment", "Awkward comment: check in", false, "not measured — no file to check in");
    } else {
      const info = await spRequest(site, "GET", `${byId(bearer.id)}?$select=CheckOutType`);
      const heldNow = info.ok && Number(((info.data ?? {}) as { CheckOutType?: unknown }).CheckOutType ?? 2) !== 2;
      const out = heldNow ? null : await checkOutFile(site, bearer.url);
      if (out !== null && !out.ok) {
        record("comment", "Awkward comment: check in", false, `could not check out first: ${words(out)}`);
      } else {
        const cin = await checkInFile(site, bearer.url, AWKWARD_COMMENT, false);
        if (!cin.ok) {
          record("comment", "Awkward comment: check in", false, words(cin));
        } else {
          const back = await spRequest(site, "GET", `${byId(bearer.id)}?$select=CheckInComment`);
          const got = String(((back.data ?? {}) as { CheckInComment?: unknown }).CheckInComment ?? "");
          record(
            "comment",
            "Awkward comment: check in",
            back.ok && got === AWKWARD_COMMENT,
            !back.ok
              ? `checked in, but the comment could not be read back: ${words(back)}`
              : got === AWKWARD_COMMENT
                ? "arrived as typed"
                : `arrived changed, as “${got}”`
          );
        }
      }
    }

    // ---- a typed word in the query of an address -----------------------
    {
      const word = "#2 100%2B R&D";
      const r = await spRequest(
        site,
        "GET",
        `${folderAddr}/Files?$select=Name&$filter=substringof('${spAddr(word)}',Name)`
      );
      const rows = ((r.data ?? {}) as { value?: unknown }).value;
      const hit = (Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []).map((f) => String(f.Name ?? ""));
      const ok = r.ok && hit.length > 0 && hit.every((n) => n.includes(word));
      record(
        "search",
        "Awkward word: find files by it",
        ok,
        !r.ok ? words(r) : ok ? `${hit.length} file(s), each holding the word` : `${hit.length} file(s) answered — the word did not arrive as typed`
      );
    }

    // ---- the connector's own file calls ---------------------------------
    // Not addresses, so not the rule's to fix — but upload, download and
    // replace reach a file through them, by a name or by an identifier
    // worked out from one. Measured so a fault there is known, not met.
    if (target !== undefined) {
      const meta = await connectorGetFileMetadata(site, connectorFileIdFor(site, target.url));
      const got = String(((meta.data ?? {}) as { Name?: unknown }).Name ?? "");
      record(
        "byIdentifier",
        "Awkward name: reach it by the connector's identifier (download, replace)",
        meta.ok && got === target.name,
        meta.ok ? (got === target.name ? "found" : `a different file answered: “${got}”`) : words(meta)
      );
    }
    {
      const upName = `upload ${AWKWARD}.bin`;
      const up = await connectorCreateFileBinary(
        site,
        siteRelativePath(site, folderUrl),
        upName,
        new Uint8Array([0x4c, 0x42])
      );
      const after = (await listFiles()) ?? files;
      const v = up.ok ? uploadVerdict(upName, "upload", names(after)) : { ok: false, known: false, detail: words(up) };
      // the known limit is told, not counted: it is the connector's, it
      // cannot be met, and a summary that always warns is read by nobody
      if (v.known) step("Awkward name: upload a file by it", true, v.detail);
      else record("upload", "Awkward name: upload a file by it", v.ok, v.detail);
    }

    step("Awkward text: summary", outcomes.every((o) => o.ok), summariseOutcomes(outcomes));
  } catch (e) {
    step("Awkward text: the measure stopped", false, String(e).slice(0, 300));
    if (outcomes.length > 0) step("Awkward text: summary so far", false, summariseOutcomes(outcomes));
  } finally {
    if (made) {
      // the folder takes everything in it; a file still checked out can
      // refuse that, so release each file and try once more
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
