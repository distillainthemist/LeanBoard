# The files LeanBoard and the converter share, version 1.1

Moving approved documents to a new template (Ben, 2026-12-30). LeanBoard
makes a task's folder and checks what comes back; a converter, built and
run separately, makes the new files. These files are the only link.

Version 1.0 is Appendix A of the two specifications ("Shared contract").
**It stands, except for what is below.** Copy this page into the
converter's repository and set its `schemaVersion` to `"1.1"`.

In LeanBoard: `app/src/docs/templateContract.ts` writes and reads the
files, `templateTaskModel.ts` holds the paths.

## What changed from 1.0

| # | 1.0 said | 1.1 says | Why |
|---|---|---|---|
| 1 | `schemaVersion` is `"1.0"` | `"1.1"` in every file. LeanBoard reads a result in either | The two sides must agree |
| 2 | LeanBoard imports when `_complete.json` is there | A document is ready when ITS OWN two files are there: `<docKey>.docx` and `<docKey>.result.json`. `_complete.json` may be written; LeanBoard does not read it | A controller runs the converter by hand and need not wait for a whole batch. A `.docx` with no result beside it is checked only when the controller says so ("Check its file"): that is how one converted by hand comes in |
| 3 | `_complete.json` is written last | **For each document, write the `.docx` first and the `.result.json` last** | The result file is the signal |
| 4 | One writer for each file, always | After the converter has written a document, a controller may correct it in Word in place. **The converter never writes again in a round it has finished**, and never reads its own earlier output as if it were untouched | A small fault is quicker fixed by hand than by another round |
| 5 | The template shows SharePoint's own version number | It shows the columns **DMS Version** and **Title**, through quick parts. The converter keeps those parts from the template and never types a version number | Word cannot show SharePoint's own number |
| 6 | `source.eTag` is in the manifest | Removed | A changed property moves it. LeanBoard compares the wording instead, just before publishing |
| 7 | `expectedVersion` is what will be published | It is what is expected on the day. New beside it: `dmsVersion`, the text the DMS Version column will hold, e.g. `"8.0 (New template)"` | A property may change meanwhile and move the number |
| 8 | A round follows the last one | Several rounds may be open at once, each with its own documents. A document's round is the one in the newest `request.json` that names it | Rejected documents go back while others are still out |
| 9 | `previews/` holds PDFs | There is no such folder | LeanBoard shows SharePoint's own PDF of each file |
| 10 | The columns in the file matter | The column values inside the returned file do not matter. LeanBoard writes the document's own over them: when it finds the file with its result, again on going to its owner if one has changed, and when it is published. So the file in `output/` is changed by LeanBoard after the converter has left it | Measured: a file's own values overwrite the document's |
| 11 | `cancelled.json` stops the work | There is no such file. A controller ends the task and its whole folder goes. **Before each document, the converter checks that the task's `manifest.json` is still there; gone, it stops and writes nothing more, and makes no folder** | One "End task", as an ingestion task has (Ben, 2026-12-31) |

## What LeanBoard checks for itself

LeanBoard compares `source/<docKey>.docx` with the returned file, whatever
the result file says. A difference is shown to the controller and to the
document's owner. So the converter's work is right when:

- every paragraph of the body, the footnotes and the endnotes is there, as
  often as before, word for word (quotes, dashes and spaces may be
  retyped; a paragraph may be split or joined; the order may change);
- there are as many tables and as many pictures as before;
- no tracked changes are left in the file.

Headers and footers are not compared: the template replaces them.
A heading the converter renames, or a typed number that becomes an
automatic one, IS shown as a difference. Say why in `exceptions`.

## The start of `manifest.json` in 1.1

```json
{
  "schemaVersion": "1.1",
  "taskId": "MOD-000123",
  "createdUtc": "2027-01-12T01:30:00Z",
  "createdBy": { "name": "Example Controller", "email": "controller@example.com" },
  "template": { "itemId": 14, "uniqueId": "0b6f2c1e-…", "name": "Standard Operating Procedure", "version": "3.0", "file": "template/Standard Operating Procedure.docx" },
  "documents": [
    {
      "docKey": "D0001",
      "title": "Example isolation procedure",
      "documentType": "Standard Operating Procedure",
      "source": {
        "siteUrl": "https://example.sharepoint.com/sites/dms", "libraryId": "6f1d8a52-…", "itemId": 482, "uniqueId": "c1a7d9f4-…",
        "fileName": "Example isolation procedure.docx", "webUrl": "https://…/Example%20isolation%20procedure.docx",
        "version": "7.0", "file": "source/D0001.docx"
      },
      "expectedVersion": "8.0",
      "dmsVersion": "8.0 (New template)",
      "columns": { "DocOwner": { "label": "Document owner", "type": "person", "value": { "name": "Example Owner", "email": "owner@example.com" }, "text": "Example Owner" } }
    }
  ]
}
```

In the JSON Schema (A.8): `version` becomes `{ "const": "1.1" }`; under
`manifest.documents[].source` remove `eTag` from `required` and
`properties`; under `manifest.documents[]` add `dmsVersion` (string) to
both. `request`, `result` and the exception codes are unchanged.
`request.documents[].feedback[].location` may be an empty string.
