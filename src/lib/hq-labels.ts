/** Plain words for the technical names HQ stores. Unknown names still show, just easier to read. */
import { hidingReasons, isHidingReason } from "./post-moderation-policy";

const actions: Record<string, string> = {
  "sign-in": "Signed in", "mfa-sign-in": "Signed in", "staff-enrolled": "Team member set up", "operator-provisioned": "HQ login created",
  approve: "Approved application", "approve-and-welcome": "Approved application and ID", reject: "Declined application",
  "verify-id": "Approved ID", "reject-id": "Asked for new ID photos", "save-id-name": "Saved the name on the ID",
  "request-application-info": "Asked the applicant a question", dismiss: "Dismissed report", "resolve-report": "Resolved report",
  "feedback-handled": "Closed a concern about a stay", "concern-hold": "Kept a concern for a legal claim", "concern-release": "Stopped keeping a concern", ban: "Suspended member", "restore-member": "Restored member",
  "member-suspended": "Suspended member", "member-moderation-suspended": "Suspended member after a report", "member-restored": "Restored member", "member-removed": "Removed member",
  "member-moderation-notice:sent": "Told the member", "member-moderation-notice:needs-review": "Couldn’t reach the member",
  "telegram-group-blocked": "Taken out of the Telegram group", "telegram-group-unblocked": "Can join the Telegram group again",
  "telegram-group-needs-review": "Telegram group: couldn’t change access, trying again daily",
  "telegram-group-remove-by-hand": "Telegram group: couldn’t take a deleted member out, remove them by hand",
  "telegram-post-in-group": "Checked that a post is in the Telegram group", "telegram-post-posted": "Posted again in the Telegram group",
  "stay-claim-confirm": "Recorded a guest’s stay", "stay-claim-close": "Couldn’t confirm a guest’s stay",
  "listing-hide": "Hid post", "listing-restore": "Restored post", "experience-hide": "Hid review", "experience-restore": "Restored review", "review-writer-asked": "Asked the writer of a reported review", "review-removed": "Removed a reported review", "review-kept": "Kept a reported review", "experience-seen": "Looked at a “No”", "experience-remove-reply": "Removed a reply", "stay-counts": "Confirmed a stay took place", "stay-not-counted": "Left out a stay that didn’t take place",
};

const plain = (value: string) => {
  const text = value.replace(/[-_:]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Some actions are recorded twice: when they start and once they are done. */
export function hqActionLabel(action: string) {
  const [, name, phase] = /^(.*?)(?::(requested|completed))?$/.exec(action)!;
  return `${actions[name] ?? plain(name)}${phase === "requested" ? " (started)" : phase === "completed" ? " (done)" : ""}`;
}

/** Hiding a post stores its reason as JSON. */
export function hqReasonLabel(reason: string | null) {
  if (!reason?.startsWith("{")) return reason;
  try {
    const { reason: code, notes } = JSON.parse(reason) as { reason?: string; notes?: string };
    return [isHidingReason(code) ? hidingReasons[code] : code, notes].filter(Boolean).join(" · ") || null;
  } catch { return reason; }
}

const notices: [RegExp, string][] = [
  [/^launch-transition:.*:before$/, "Free posting ends soon"], [/^launch-transition:.*:after$/, "Free posting has ended"],
  [/^membership-ending:/, "Membership ends soon"], [/^membership-ended:/, "Membership has ended"],
  [/^membership-grace-reminder:/, "Posts will be hidden soon"], [/^membership-posts-hidden:/, "Posts are hidden"],
  [/^post-moderation:/, "Post hidden or restored"], [/^member-moderation:/, "Account suspended or restored"],
  [/^stay-guest:/, "Stay recorded, to the guest"], [/^stay-host:/, "Stay recorded, to the host"], [/^stay-cancelled:/, "Stay cancelled"],
  [/^stay-dates:/, "Stay dates changed"], [/^stay-denied:/, "Stay didn’t take place"],
  [/^house-guide:/, "House guide shared, to the guest"], [/^house-guide-note:/, "Guest’s note, to the host"],
  [/^stay-claim:/, "Guest’s stay, to the host"], [/^stay-claim-(no|quiet|closed):/, "Stay not confirmed, to the guest"], [/^stay-claim-team:/, "Stay recorded by our team, to the host"],
  [/^post-outcome:/, "Did you find someone?"],
  [/^stay-feedback:/, "Private stay feedback"], [/^experience:/, "Stay review reminder"], [/^review-written:/, "The other person wrote a review"], [/^review-out:/, "Stay review published"], [/^review-question:/, "Asked the writer of a review"], [/^review-decision:/, "Decision about a review"],
];
export const hqNoticeLabel = (key: string) => notices.find(([pattern]) => pattern.test(key))?.[1] ?? plain(key.replace(/:.*$/, ""));

export function hqPostKeyLabel(key: string) {
  const [, kind, id, extra] = /^(offer|search):(\d+)(.*)$/.exec(key) ?? [];
  if (key.startsWith("digest:")) return "Summary for the group";
  return kind ? `Home ${kind} #${id}${extra ? ` (${plain(extra).toLowerCase()})` : ""}` : key;
}

export const hqStatusLabel = plain;
