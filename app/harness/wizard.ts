import "../src/style.css";
import { MeetingWizardView } from "../../controls/MeetingWizard/editor";
import { emptyDraft, parseWizardDraft, serializeWizardDraft } from "../../controls/MeetingWizard/types";

const ed = new MeetingWizardView(document.getElementById("w")!, {
  onChange: (draft) => ((window as unknown as { out: string }).out = serializeWizardDraft(draft)),
  onSubmit: () => undefined,
});
ed.setOrgTree([
  { site: "Bendigo", departments: [{ department: "Packaging", areas: ["Line 1", "Line 2"] }, { department: "Distillery", areas: [] }] },
  { site: "Melbourne", departments: [{ department: "Sales", areas: [] }] },
]);
const d = emptyDraft();
d.title = "Daily packaging huddle";
d.org = { site: "Bendigo", department: "Packaging", area: "" };
d.alsoOrgs = [{ site: "Bendigo", department: "Distillery", area: "" }];
// ?topics=1: a weekly meeting with a rotation, on whose board a
// Priorities card is focused by topic (2026-12-29)
const topics = new URLSearchParams(location.search).get("topics") === "1";
if (topics) ed.setTopicFocused(true);
ed.setDraft(topics ? parseWizardDraft(JSON.stringify({ title: "Weekly review", config: { category: "weekly", daysOfWeek: "Mon", weekTopics: ["Safety", "Quality", "Cost"] } })) : d);
(window as unknown as { ed: MeetingWizardView }).ed = ed;
