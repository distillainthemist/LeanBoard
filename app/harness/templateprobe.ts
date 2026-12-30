// Settings → Documents → Template change on made-up documents and a
// made-up run (2026-12-30): the two searches, the button, the results,
// the two previews and "Remove the test files".
import "../src/style.css";
import { ensureStylesheet } from "../../shared/ui/dom";
import { LTK_BASE_CSS } from "../../shared/ui/baseCss";
import { mountTemplateProbe } from "../src/docs/templateProbe";
import type { DocLibrary } from "../src/docs/docsStore";

ensureStylesheet("ltk-base-css", LTK_BASE_CSS);
const lib = (listId: string, libType: string, title: string) => ({ listId, libType, name: title, siteUrl: "", config: { title, columns: [] } }) as unknown as DocLibrary;
const names = ["Crane isolation.docx", "Oven start-up.docx", "Forklift pre-start.docx"];
const page = (text: string) => `data:text/html,${encodeURIComponent(`<body style="font-family:serif;padding:24px"><h2>${text}</h2><p>A page.</p></body>`)}`;
mountTemplateProbe(document.getElementById("box")!, {
  site: "https://example.sharepoint.com/sites/dms",
  libraries: [lib("s", "standard", "Controlled standards"), lib("i", "ingestion", "Bulk drop")],
  docIdInternal: "",
  find: async (q) => [{ rows: names.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((n) => ({ uniqueId: n, name: n, values: {} })), failed: false }],
  run: async (input, onStep) => {
    onStep({ name: "The two documents", ok: true, detail: `“${input.doc.uniqueId}” is copied; the content of “${input.other.uniqueId}” goes over the copy` });
    await new Promise((r) => setTimeout(r, 400));
    onStep({ name: "Columns the new file changed", ok: true, detail: "2. Owner: “Ann Lee” became “Bo Park”; Next review date: “2027-03-01” became empty" });
    onStep({ name: "Put them back", ok: false, detail: "still wrong: Owner: “Ann Lee” became “Bo Park”" });
    return { waiting: page("The new file"), after: page("After the change"), remove: async () => "" };
  },
});
