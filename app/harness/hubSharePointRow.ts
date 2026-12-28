// A document as RenderListDataAsStream answers it.
export function appearsAs(d: { id: number; name: string; at: number }): Record<string, unknown> {
  const iso = new Date(d.at).toISOString();
  return {
    ID: String(d.id),
    FSObjType: "0",
    FileLeafRef: d.name,
    FileRef: `/sites/dms/Standards/${d.name}`,
    Title: d.name.replace(/\.docx$/, ""),
    Modified: iso,
    "Modified.": iso,
    Editor: [{ title: "Smith, Jane", email: "jane@example.test" }],
    _UIVersionString: "1.0",
  };
}
