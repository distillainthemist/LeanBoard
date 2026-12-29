// Read-back verification for deploy-schema.mjs: every table, its keys and
// the state of each key's index (it is made in the background, AFTER the
// deploy has said it is done, and fails there where rows clash), every
// text column shorter than the schema says, each relationship asked by a
// filter, and the LeanToolKitData solution's component count.
//
// Usage: node data/verify-schema.mjs <env-url> <token-file>

import { readFileSync } from "node:fs";
import { LOOKUPS, TABLES } from "./schema.mjs";

const [envUrl, tokenFile] = process.argv.slice(2);
const t = JSON.parse(readFileSync(tokenFile, "utf8")).access_token;
const api = `${envUrl.replace(/\/$/, "")}/api/data/v9.2`;
const get = async (p) => {
  const res = await fetch(`${api}/${p}`, {
    headers: { Authorization: `Bearer ${t}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`${p} -> ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
};

for (const table of TABLES) {
  const d = await get(`EntityDefinitions(LogicalName='${table.logical}')?$select=LogicalName,EntitySetName`);
  const keys = await get(`EntityDefinitions(LogicalName='${table.logical}')/Keys?$select=SchemaName,EntityKeyIndexStatus`);
  console.log(`${table.logical} ok  set=${d.EntitySetName}  keys=[${keys.value.map((k) => `${k.SchemaName}:${k.EntityKeyIndexStatus}`).join(",")}]`);
  for (const kind of ["Memo", "String"]) {
    const cols = await get(`EntityDefinitions(LogicalName='${table.logical}')/Attributes/Microsoft.Dynamics.CRM.${kind}AttributeMetadata?$select=LogicalName,MaxLength`);
    for (const c of cols.value) {
      const want = table.columns[c.LogicalName]?.max;
      if (want !== undefined && c.MaxLength < want) console.log(`  SHORT ${table.logical}.${c.LogicalName}: ${c.MaxLength}, the schema says ${want}`);
    }
  }
}
// a parent found by its children, as store/actions.ts asks for a person's
for (const rel of LOOKUPS.filter((l) => l.schemaName === "ben_ltkaction_people")) {
  const r = await get(`${rel.referenced}s?$select=ben_actionid&$top=1&$filter=${encodeURIComponent(`${rel.schemaName}/any(p:p/ben_whoid eq 'nobody')`)}`);
  console.log(`filter over ${rel.schemaName}: answered, ${r.value.length} rows for nobody`);
}
const sol = await get("solutions?$select=solutionid,uniquename,version&$filter=uniquename eq 'LeanToolKitData'");
console.log("solution:", sol.value[0]?.uniquename, sol.value[0]?.version);
const comps = await get(`solutioncomponents?$select=componenttype&$filter=_solutionid_value eq ${sol.value[0].solutionid}`);
console.log("solution components:", comps.value.length);
