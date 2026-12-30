// SharePoint's own PDF of a Word file, for a frame: what the test in
// Settings and the side-by-side review both show. "" = there is none.
import { driveIdFor, presignedUrls } from "./data";
import { DocRow, transformPdfUrl } from "./rows";
import { fetchFileUid } from "./sp";

export async function wordPdfByUid(site: string, listId: string, uid: string): Promise<string> {
  if (uid === "") return "";
  const drive = await driveIdFor(site, listId);
  if (drive === "") return "";
  const p = await presignedUrls(site, drive, { uniqueId: uid } as DocRow);
  return transformPdfUrl(p.thumbUrl, "docx");
}
export const wordPdfUrl = async (site: string, listId: string, serverUrl: string): Promise<string> => wordPdfByUid(site, listId, await fetchFileUid(site, serverUrl));
