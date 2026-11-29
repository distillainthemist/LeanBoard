// Where the signed-in person's other addresses come from (identity.ts):
// their roster row, and their own directory profile. Kept apart so the
// shell loads no connector for it — main.ts reaches it by dynamic
// import, once, after the host has answered.

import { Office365UsersService } from "./generated/services/Office365UsersService";
import { viewerPerson } from "./store/people";

/** The address on the person's LeanBoard roster row: the sign-in name
 *  when they registered themselves, the mail address when an admin
 *  added them from the directory. */
export async function rosterAddress(objectId: string): Promise<(string | undefined)[]> {
  return [(await viewerPerson(objectId))?.email];
}

/** The person's own directory profile: their mail address and their
 *  sign-in name. The two differ for some people — which is the whole
 *  reason this is read. */
export async function directoryAddresses(): Promise<(string | undefined)[]> {
  const r = await Office365UsersService.MyProfile_V2("mail,userPrincipalName");
  return [r.data?.mail, r.data?.userPrincipalName];
}
