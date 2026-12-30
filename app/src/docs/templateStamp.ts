// Which template a document is on, as its library's columns say it:
// written when it is created from one (addDocument.ts) and when it is
// moved to one (templateRun.ts). The ID is the template file's own.
import { AddFieldValue, libRoleInternal } from "./model";
import type { TemplateRef } from "./templateTaskModel";

export interface TemplateColumns {
  id: string;
  name: string;
  version: string;
}
/** Where a library says which template a document is on ("" = it has no
 *  such column). */
export const templateColumns = (columns: { internal: string; role: string }[]): TemplateColumns => ({
  id: libRoleInternal(columns, "templateId"),
  name: libRoleInternal(columns, "template"),
  version: libRoleInternal(columns, "templateVersion"),
});
/** What those columns are to say. */
export function templateWrites(c: TemplateColumns, t: TemplateRef): AddFieldValue[] {
  return [
    { internal: c.id, kind: "text" as const, text: t.uid },
    { internal: c.name, kind: "text" as const, text: t.name },
    { internal: c.version, kind: "text" as const, text: t.version },
  ].filter((w) => w.internal !== "" && w.text !== "");
}
