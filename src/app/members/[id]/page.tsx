import { PreviewContactRow } from "@/components/member-contact-row";
import { liveOfferFilter } from "@/lib/post-discovery";
import { HistoryBack } from "@/components/v6/history-back";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { currentUser } from "@/lib/session";
import { getPublicProfile } from "@/lib/members";
import { getDb } from "@/db";
import { listings, users } from "@/db/schema";
import { AvatarZoom } from "@/components/avatar-zoom";
import { Avatar } from "@/components/avatar";
import { reviewsAbout } from "@/lib/stays";
import { reviewsEnabled } from "@/lib/pilot-flags";
import { VerifiedMark } from "@/components/brand/trust";
import { PostKind } from "@/components/post-kind";
import { profilePromptKeys, profilePrompts } from "@/lib/profile-prompts";
import { socialLabel } from "@/lib/social-link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Member · SimbaCasa" };

/** A member's profile, for other signed-in members. */
export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?next=/members/${id}`);

  const isSelf = viewer.id === id;
  // Profiles are for approved members, like the rest of the full details.
  if (!isSelf && !viewer.isAdmin && viewer.memberStatus !== "member") redirect("/join");

  const person = await getPublicProfile(id);
  if (!person || person.isBanned || (person.memberStatus !== "member" && !isSelf && !viewer.isAdmin)) {
    notFound();
  }

  const sharedAnswers = profilePromptKeys.flatMap((key) => {
    const reply = person.profileAnswers[key];
    return typeof reply === "string" && reply ? [{ key, answer: reply }] : [];
  });
  const reviews = await reviewsAbout(id);
  const places = await getDb()
    .select({ id: listings.id, title: listings.title, contactable: users.telegramHandle })
    .from(listings).innerJoin(users, eq(listings.hostId, users.id))
    .where(and(eq(listings.hostId, id), liveOfferFilter()))
    .orderBy(desc(listings.createdAt))
    .limit(20);

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-8 sm:pt-8">
      <div className="mb-2"><HistoryBack fallback="/" /></div>
      {/* One profile for everyone: host today, seeker tomorrow, same page. */}
      <header>
        <AvatarZoom name={person.name} image={person.image} size={88} />
        <h1 className="v6-h1 mt-4">{person.name ?? "A member"}.</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {person.memberStatus === "member" && <VerifiedMark label="Approved member" />}
        </div>
        <p className="mt-1.5 text-sm text-ink-muted">
          Member since {new Date(person.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
        </p>
      </header>

      <section className="mt-8">
        <h2 className="v6-h2">{isSelf ? "A little about me." : "A little about them."}</h2>
        {person.bio ? (
          <p className="mt-2 whitespace-pre-wrap text-[1rem] leading-relaxed text-ink">{person.bio}</p>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {isSelf ? "You haven't introduced yourself yet. A few lines go a long way." : "No introduction yet."}
          </p>
        )}
        {socialLabel(person.socialUrl) && (
          <p className="mt-3 text-sm">
            <a href={person.socialUrl!} target="_blank" rel="nofollow noopener noreferrer ugc" className="v6-link">
              {socialLabel(person.socialUrl)}
            </a>
          </p>
        )}
        {sharedAnswers.length > 0 && (
          <dl aria-label="Profile questions" className="mt-5 divide-y divide-line border-y border-line">
            {sharedAnswers.map(({ key, answer }) => (
              <div key={key} className="py-3">
                <dt className="font-medium">{profilePrompts[key]}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-ink-soft">{answer}</dd>
              </div>
            ))}
          </dl>
        )}
        {isSelf && (
          <Link href="/profile" className="btn btn-secondary mt-4">Edit profile</Link>
        )}
      </section>

      {/* Written reviews: hidden during the pilot (P0-F, REVIEWS_ENABLED). Data is kept. */}
      {reviewsEnabled() && <section className="mt-10">
        <h2 className="v6-h2 border-t border-[#E8E1D6] pt-6">
          Reviews.{reviews.length > 0 && <span className="text-ink-muted font-normal"> · {reviews.length}</span>}
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">No reviews yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {reviews.map((r) => (
              <article key={r.id} className="border-b border-[#E8E1D6] py-4">
                <div className="flex items-center gap-2.5">
                  <Avatar name={r.author.name} image={r.author.image} size={28} />
                  <div className="min-w-0 text-sm">
                    <Link href={`/members/${r.author.id}`} className="font-medium hover:underline">
                      {r.author.name ?? "A member"}
                    </Link>
                    <span className="text-ink-faint">
                      {" "}· {r.byHost ? "hosted them" : "stayed at their place"} ·{" "}
                      {r.createdAt.toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                    </span>
                  </div>
                </div>
                <p className="mt-2.5 whitespace-pre-wrap leading-relaxed">{r.body}</p>
                <p className="mt-2 text-xs text-ink-faint">{r.listingTitle}</p>
              </article>
            ))}
          </div>
        )}
      </section>}

      {/* Same sections for everyone, so hosting doesn't rank above looking.
          Home searches aren't listed on profiles yet (People looking, Sprint 2). */}
      <section className="mt-10">
        <h2 className="v6-h2 border-t border-[#E8E1D6] pt-6">
          Homes shared.{places.length > 0 && <span className="text-ink-muted font-normal"> · {places.length}</span>}
        </h2>
        {places.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            {isSelf ? "You're not sharing a home right now." : "Not sharing a home right now."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {places.map((p) => (
              <li key={p.id}>
                <Link href={`/listing/${p.id}`} className="flex items-center justify-between gap-4 py-3 group">
                  <span className="min-w-0">
                    <PostKind kind="offer" />
                    <span className="mt-0.5 block font-medium truncate group-hover:underline underline-offset-2">{p.title}</span>
                  </span>
                  <span aria-hidden className="text-petrol">→</span>
                </Link>
                {!isSelf && <PreviewContactRow kind="offer" listingId={p.id} viewer={viewer}
                  member={{ id, name: person.name, image: person.image, contactable: Boolean(p.contactable) }} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* What the marks mean, available but secondary. They confirm facts we
          checked, nothing more: never a promise about how someone behaves. */}
      <details className="group mt-10 border-t border-[#E8E1D6] pt-2">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
          What we checked
          <span aria-hidden className="text-xl leading-none text-petrol transition-transform group-open:rotate-45">+</span>
        </summary>
        <ul className="mt-1 space-y-2 text-sm text-ink-soft">
          <li className="flex gap-2.5">
            <Check on={person.memberStatus === "member"} />
            <span>
              <span className="font-medium text-ink">Approved member.</span>{" "}
              {person.memberStatus === "member"
                ? "An admin approved them after a member invited them or they joined the Telegram group."
                : "Not approved yet."}
            </span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-ink-muted">
          Community approval isn&apos;t an official ID verification: how SimbaCasa
          verifies identity is still being decided. It tells you someone is part
          of the community, not how they&apos;ll behave. Meet and agree things the
          way you normally would.
        </p>
      </details>
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`mt-0.5 grid size-[1.125rem] shrink-0 place-items-center rounded-full ${
      on ? "bg-petrol text-white" : "border border-line-strong text-ink-faint"}`}>
      {on ? (
        <svg viewBox="0 0 12 12" width={10} height={10}>
          <path d="M2.5 6.3l2.3 2.2L9.5 3.8" fill="none" stroke="currentColor" strokeWidth={1.8}
                strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : <span className="text-[0.625rem] leading-none">−</span>}
    </span>
  );
}
