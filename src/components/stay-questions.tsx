import Link from "next/link";
import { formatRange } from "@/lib/dates";
import type { openOutcomeQuestions } from "@/lib/post-outcomes";
import { claimIsOver, formatClaimPeriods, type ClaimView } from "@/lib/stay-claims";
import { Notification } from "./v6/notification";

function question({ name, asHost, state, canAskTeam, periods }: ClaimView) {
  if (asHost) return { title: `${claimIsOver(periods) ? "Was" : "Is"} ${name} your guest?`, action: "Have a look" };
  if (state === "team") return { title: "Our team is having a look at your stay.", action: "See details" };
  if (state === "declined") return { title: `${name} told us this stay isn’t right.`, action: "Ask our team" };
  return { title: `Waiting for ${name} to confirm your stay.`, action: canAskTeam ? "Ask our team" : "See details" };
}

/** At the top of My Posts: stays that still need a yes, and posts that ended without an answer. */
export function StayQuestions({ claims, outcomes }: { claims: ClaimView[]; outcomes: Awaited<ReturnType<typeof openOutcomeQuestions>> }) {
  if (!claims.length && !outcomes.length) return null;
  return <div className="mb-6 space-y-2">
    {claims.map(claim => {
      const { title, action } = question(claim);
      const mine = claim.asHost || claim.canAskTeam;
      return <Notification key={claim.id} tone={mine ? "action" : "info"} announce="off" title={title}
        action={<Link href={`/stay-claims/${claim.id}`} className={`btn ${mine ? "btn-primary" : "btn-secondary"} !no-underline`}>{action}</Link>}>
        {claim.title}, {formatClaimPeriods(claim.periods)}
      </Notification>;
    })}
    {outcomes.map(outcome => <Notification key={outcome.id} tone="action" announce="off" title={outcome.kind === "offer" ? "Did you find someone?" : "Did you find a home?"}
      action={<Link href={`/found/${outcome.id}`} className="btn btn-primary !no-underline">Tell us</Link>}>
      {outcome.kind === "offer" ? outcome.title : `Your search in ${outcome.city}`}, {formatRange(outcome.startDay, outcome.endDay)}
    </Notification>)}
  </div>;
}
