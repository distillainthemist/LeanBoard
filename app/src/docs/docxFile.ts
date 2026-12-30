// A Word file in SharePoint, read as bytes and as words.
import { browserInflate } from "../../../shared/export/xlsx";
import { bytesFromConnector, describeAnswer, textFromConnector } from "./connectorBytes";
import { DocxRead, readDocx } from "./docxText";
import { spErrorText } from "./model";
import { connectorFileIdFor, connectorGetFileContent } from "./sp";

export async function readWordBytes(site: string, serverUrl: string): Promise<Uint8Array> {
  const r = await connectorGetFileContent(site, connectorFileIdFor(site, serverUrl));
  if (!r.ok) throw new Error(spErrorText(r.status));
  const bytes = bytesFromConnector(r.data, "PK");
  if (bytes === null) throw new Error(`the answer was ${describeAnswer(r.data)}, not a Word file`);
  return bytes;
}
export const readWordFile = async (site: string, serverUrl: string): Promise<DocxRead> => readDocx(await readWordBytes(site, serverUrl), browserInflate);

/** A small text file (the converter's JSON). */
export async function readTextFile(site: string, serverUrl: string): Promise<string> {
  const r = await connectorGetFileContent(site, connectorFileIdFor(site, serverUrl));
  if (!r.ok) throw new Error(spErrorText(r.status));
  return textFromConnector(r.data);
}
