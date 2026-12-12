import { changeInvitationAccess } from "./invitation-actions";
import { WithdrawalReview } from "@/components/withdrawal-review";
import { renewalTestEnabled } from "@/lib/membership-contract";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { currentUser } from "@/lib/session";
import { getDb } from "@/db";
import { reports, listings, users, membershipDeclarations } from "@/db/schema";
import { allMembers, pendingJoinRequests } from "@/lib/members";
import { AdminActions, FeedbackHandledButton } from "@/components/admin-actions";
import { feedbackForAdmin, MOOD_LABEL } from "@/lib/stay-feedback";
import { formatDay, formatRange } from "@/lib/dates";
import { JoinReviewActions, IdReviewActions } from "@/components/join-review-actions";
import { pendingIdChecks } from "@/lib/id-check";
import { referralOptions, type ApplicationProfile } from "@/lib/application-profile";
import { socialLabel } from "@/lib/social-link";
import { AvatarZoom } from "@/components/avatar-zoom";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · SimbaCasa", robots: { index: false, follow: false } };

const host = alias(users, "host");
const hostInviter = alias(users, "host_inviter");

const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "");
const who = (u: { name: string | null; telegramHandle: string | null }) =>
  [u.name, u.telegramHandle].filter(Boolean).join(" · ") || "a member";

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/admin");
  if (!user.isAdmin || user.isBanned) redirect("/");

  const [requests, idChecks, members, rows, feedback] = await Promise.all([
    pendingJoinRequests(),
    pendingIdChecks(),
    allMembers(),
    getDb()
      .select({
        report: reports,
        listing: { id: listings.id, title: listings.title, status: listings.status, hostId: listings.hostId },
        reporter: { name: users.name, telegramHandle: users.telegramHandle },
        host: { name: host.name, telegramHandle: host.telegramHandle },
        hostInviter: { name: hostInviter.name, telegramHandle: hostInviter.telegramHandle },
      })
      .from(reports)
      .innerJoin(listings, eq(reports.listingId, listings.id))
      .leftJoin(users, eq(reports.reporterId, users.id)) // null: reporter deleted their account
      .innerJoin(host, eq(listings.hostId, host.id))
      .leftJoin(hostInviter, eq(host.invitedById, hostInviter.id))
      .orderBy(desc(reports.createdAt))
      .limit(100),
    feedbackForAdmin(),
  ]);
  const declarations = renewalTestEnabled() ? await getDb().select().from(membershipDeclarations)
    .orderBy(desc(membershipDeclarations.submittedAt)).limit(50) : [];
  const openFlags = feedback.filter((f) => f.flagOpen).length;

  const open = rows.filter((r) => r.report.status === "open");
  const closed = rows.filter((r) => r.report.status !== "open");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/admin/membership" className="v6-link mb-4 inline-block">Membership and publishing</Link>
      <h1 className="text-2xl font-medium tracking-tight">Join requests</h1>
      {requests.length === 0 ? (
        <p className="card p-8 mt-6 text-center text-ink-soft">Nobody waiting.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map(({ person, inviter }) => (
            <article key={person.id} className="card p-4">
              <div>
                <div className="flex gap-3 min-w-0">
                  <AvatarZoom name={person.name} image={person.image} size={44} />
                  <div className="min-w-0">
                    <p className="font-medium">{who(person)}</p>
                    <p className="mt-1 text-sm">
                      {inviter ? (
                        <>
                          Invited by <span className="font-medium">{who(inviter)}</span>
                          <span className="text-ink-faint tabular-nums">
                            {" · "}{inviter.invitedCount} invited, {inviter.approvedCount} approved
                            {inviter.bannedCount > 0 && `, ${inviter.bannedCount} banned`}
                          </span>
                        </>
                      ) : (
                        <span className="text-ink-soft">No invite link: says they're already in the Telegram group</span>
                      )}
                    </p>
                    {person.bio && (
                      <p className="mt-2 text-sm text-ink-soft whitespace-pre-wrap">{person.bio}</p>
                    )}
                    <p className="mt-1.5 text-xs text-ink-faint">
                      Asked {date(person.joinRequestedAt)}
                      {!person.telegramHandle && " · no Telegram username yet"}
                    </p>
                  </div>
                </div>
              </div>
              <ApplicationDetails application={person.applicationProfile} />
              <div className="mt-4">
                <JoinReviewActions userId={person.id} name={person.name ?? "this person"} />
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="mt-12 text-xl font-medium tracking-tight">Application and identity checks</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Compare the ID with the selfie. Either answer deletes both photos; only
        the result, the date and your name are kept. Each photo opened is logged.
      </p>
      {idChecks.length === 0 ? (
        <p className="card p-8 mt-6 text-center text-ink-soft">Nobody waiting.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {idChecks.map((p) => (
            <article key={p.id} className="card p-4">
              <div className="min-w-0">
                <p className="font-medium">{who(p)}</p>
                <p className="mt-0.5 text-xs text-ink-faint">Sent {date(p.idSubmittedAt)}</p>
                {p.inviterName && <p className="mt-1 text-sm text-ink-muted">Invited by {p.inviterName}</p>}
              </div>
              <ApplicationDetails application={p.applicationProfile} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[p.docUrl, p.selfieUrl].map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={i === 0 ? "ID" : "Selfie"} referrerPolicy="no-referrer"
                         className="w-full h-48 sm:h-64 rounded-lg border border-line object-contain bg-paper" />
                    <span className="mt-1 block text-xs text-ink-faint">{i === 0 ? "ID" : "Selfie"}</span>
                  </a>
                ))}
              </div>
              <div className="mt-4">
                <IdReviewActions userId={p.id} name={p.name ?? "this person"} isApplication={p.memberStatus === "pending"} />
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="mt-12 text-xl font-medium tracking-tight">Reports</h2>
      {open.length === 0 ? (
        <p className="card p-8 mt-6 text-center text-ink-soft">Nothing to look at.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {open.map(({ report, listing, reporter, host, hostInviter }) => (
            <article key={report.id} className="card p-4">
              <div>
                <div className="min-w-0">
                  <Link href={`/listing/${listing.id}`} className="font-medium hover:underline">
                    {listing.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Posted by {who(host)}
                    {hostInviter?.name || hostInviter?.telegramHandle
                      ? `, invited by ${who(hostInviter)}`
                      : ", no inviter on record"}
                  </p>
                  <p className="mt-1 text-sm text-ink-soft whitespace-pre-wrap">{report.reason}</p>
                  <p className="mt-1.5 text-xs text-ink-faint">
                    from {reporter ? (reporter.telegramHandle ?? reporter.name ?? "a member") : "a deleted account"} · {date(new Date(report.createdAt))}
                    {listing.status === "hidden" && " · listing already hidden"}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <AdminActions reportId={report.id} listingId={listing.id}
                              hostId={listing.hostId} hidden={listing.status === "hidden"} />
              </div>
            </article>
          ))}
        </div>
      )}

      {closed.length > 0 && (
        <details className="mt-6">
          <summary className="text-sm text-ink-soft cursor-pointer">
            {closed.length} resolved
          </summary>
          <div className="mt-3 space-y-2">
            {closed.map(({ report, listing }) => (
              <p key={report.id} className="text-sm text-ink-faint">
                <span className="capitalize">{report.status}</span> · {listing.title}
              </p>
            ))}
          </div>
        </details>
      )}

      {/* Private feedback after stays: only admins ever see this (docs/STAY_FEEDBACK.md). */}
      <h2 id="stay-feedback" className="mt-12 scroll-mt-6 text-xl font-medium tracking-tight">After stays</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Private check-ins from hosts and guests. Never shown to the other person.
        {openFlags > 0 && <span className="font-medium text-delete"> {openFlags} open {openFlags === 1 ? "flag" : "flags"}.</span>}
      </p>
      {feedback.length === 0 ? (
        <p className="card p-8 mt-6 text-center text-ink-soft">No answers yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {feedback.map((f) => (
            <article key={f.id} id={`feedback-${f.id}`}
                     className={`card scroll-mt-6 p-4 ${f.flagOpen ? "border-l-4 border-l-delete" : ""}`}>
              <p className={`font-medium ${f.mood === "not_right" ? "text-delete" : "text-ink"}`}>
                {MOOD_LABEL[f.mood]}
                {f.flagOpen && <span className="text-sm font-normal"> · open</span>}
              </p>
              <p className="mt-1 text-sm">
                <Link href={`/members/${f.author.id}`} className="font-medium hover:underline">{f.author.name ?? "A member"}</Link>
                <span className="text-ink-soft"> ({f.role}) about </span>
                {f.other
                  ? <Link href={`/members/${f.other.id}`} className="font-medium hover:underline">{f.other.name ?? "a member"}</Link>
                  : <span className="text-ink-soft">a deleted account</span>}
              </p>
              {f.note && <p className="mt-2 text-sm text-ink whitespace-pre-wrap">{f.note}</p>}
              <p className="mt-1.5 text-xs text-ink-faint">
                {f.listingId !== null
                  ? <Link href={`/listing/${f.listingId}`} className="underline underline-offset-2">{f.listingTitle}</Link>
                  : f.listingTitle}
                {f.startsOn !== null && f.endsOn !== null ? ` · ${formatRange(f.startsOn, f.endsOn)}`
                  : f.endsOn !== null ? ` · until ${formatDay(f.endsOn)}` : ""}
                {" · stay #"}{f.stayId}{" · answered "}{date(f.createdAt)}
                {f.updatedAt.getTime() - f.createdAt.getTime() > 60_000 && `, changed ${date(f.updatedAt)}`}
                {f.handledAt && ` · handled ${date(f.handledAt)}${f.handledByName ? ` by ${f.handledByName}` : ""}`}
              </p>
              {f.flagOpen && <div className="mt-4"><FeedbackHandledButton feedbackId={f.id} /></div>}
            </article>
          ))}
        </div>
      )}

      {declarations.length > 0 && <section className="mt-12">
        <h2 className="text-xl font-medium">Test membership declarations</h2>
        <ul className="mt-3 space-y-3">
          {declarations.map((entry) => <li key={entry.id} className="card break-words p-4">
            <p className="font-medium">{entry.kind} · {entry.name}</p>
            <p>{entry.email} · {entry.contractRef}</p>
            <p>Received {entry.submittedAt.toISOString()} · {entry.confirmedAt ? "Receipt sent" : "Receipt pending"}</p>
            <p>{entry.effectiveAt ? `Effective ${entry.effectiveAt.toISOString()}` : "Needs review"}</p>
            {entry.desiredDate && <p>Requested end {entry.desiredDate}</p>}
            {entry.reason && <p className="whitespace-pre-wrap">{entry.reason}</p>}
            {entry.kind === "withdraw" && !entry.reviewedAt && <WithdrawalReview id={entry.id} />}
          </li>)}
        </ul>
      </section>}

      <h2 className="mt-12 text-xl font-medium tracking-tight">Members</h2>
      <p className="mt-1 text-sm text-ink-soft tabular-nums">
        {members.filter((m) => m.person.memberStatus === "member").length} members
      </p>
      <div className="mt-4 card divide-y divide-line">
        {members.map(({ person, inviter }) => (
          <div key={person.id} className="p-3 flex items-center gap-3 text-sm">
            <AvatarZoom name={person.name} image={person.image} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate">
                <Link href={`/members/${person.id}`} className="font-medium hover:underline">
                  {person.name ?? "No name"}
                </Link>
                {person.telegramHandle && <span className="text-ink-faint"> {person.telegramHandle}</span>}
              </p>
              <p className="text-xs text-ink-faint truncate">
                {inviter ? `Invited by ${who(inviter)}` : "No inviter (founding group member)"}
                {" · since "}{date(person.createdAt)}
                {person.idCheckStatus === "verified" &&
                  ` · ID checked ${date(person.idCheckedAt)}${person.idCheckedBy ? ` by ${person.idCheckedBy}` : ""}`}
              </p>
            </div>
            {person.memberStatus === "member" && !person.isBanned && (
              <form action={changeInvitationAccess} className="shrink-0">
                <input type="hidden" name="member" value={person.id} />
                <button className="v6-link min-h-11 text-xs" name="mode" value={person.invitationsDisabled ? "enable" : "disable"}>
                  {person.invitationsDisabled ? "Enable invitations" : "Disable invitations"}
                </button>
              </form>
            )}
            <span className="text-xs text-ink-soft shrink-0">
              {person.isBanned ? "Banned"
                : person.memberStatus === "member" ? ""
                : person.memberStatus === "rejected" ? "Rejected"
                : person.joinRequestedAt ? "Waiting" : "Hasn't asked"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ApplicationDetails({ application }: { application: ApplicationProfile | null }) {
  if (!application) return null;
  const network = socialLabel(application.socialUrl);
  return (
    <details className="mt-3 text-sm text-ink-soft">
      <summary className="cursor-pointer font-medium text-petrol">Onboarding answers</summary>
      <dl className="mt-2 space-y-3">
        {application.referralSource && (
          <div><dt className="font-medium">How did you hear about us?</dt><dd>{referralOptions[application.referralSource]}</dd></div>
        )}
        <div><dt className="font-medium">What brought you here?</dt><dd className="whitespace-pre-wrap break-words">{application.motivation}</dd></div>
        <div>
          <dt className="font-medium">Social profile</dt>
          <dd>{network && application.socialUrl ? (
            <a href={application.socialUrl} target="_blank" rel="noopener noreferrer" className="v6-link">{network}</a>
          ) : "No link shared"}</dd>
        </div>
      </dl>
    </details>
  );
}
