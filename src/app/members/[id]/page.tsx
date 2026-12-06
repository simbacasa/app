import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { currentUser } from "@/lib/session";
import { getPublicProfile } from "@/lib/members";
import { getDb } from "@/db";
import { listings } from "@/db/schema";
import { AvatarZoom } from "@/components/avatar-zoom";
import { Avatar } from "@/components/avatar";
import { reviewsAbout } from "@/lib/stays";
import { VerifiedMark } from "@/components/brand/trust";
import { SunRays } from "@/components/brand/sun-rays";
import { PostKind } from "@/components/post-kind";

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

  const reviews = await reviewsAbout(id);
  const places = await getDb()
    .select({ id: listings.id, title: listings.title })
    .from(listings)
    .where(and(eq(listings.hostId, id), eq(listings.status, "published")))
    .orderBy(desc(listings.createdAt))
    .limit(20);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      {/* One profile for everyone: host today, seeker tomorrow, same card. */}
      <header className="v3-board relative overflow-hidden rounded-md px-5 py-7 sm:px-8 sm:py-9">
        <div className="relative flex items-center gap-5 sm:gap-7">
          {/* A portrait framed by rays: the lion's sun, behind the person. */}
          <div className="relative shrink-0">
            <SunRays className="pointer-events-none absolute left-1/2 top-1/2 w-[190%] -translate-x-1/2 -translate-y-1/2 text-gold/60" />
            <div className="v3-print relative rotate-[-2deg] p-1.5">
              <AvatarZoom name={person.name} image={person.image} size={96} />
            </div>
          </div>
          <div className="min-w-0">
            <p className="retro text-[1.125rem] leading-none text-petrol">
              MEMBER SINCE {new Date(person.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" }).toUpperCase()}
            </p>
            <h1 className="v3-title mt-2 text-[clamp(2rem,1.6rem+1.6vw,2.75rem)]">{person.name ?? "A member"}</h1>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
              {person.memberStatus === "member" && <VerifiedMark label="Approved member" />}
              {person.idCheckStatus === "verified" && <VerifiedMark />}
            </div>
          </div>
        </div>
      </header>

      {person.bio ? (
        <p className="display mt-8 whitespace-pre-wrap text-[1.25rem] leading-relaxed text-ink">{person.bio}</p>
      ) : (
        <p className="mt-8 text-sm text-ink-muted">
          {isSelf ? "You haven't introduced yourself yet. A few lines go a long way." : "No introduction yet."}
        </p>
      )}
      {isSelf && (
        <Link href="/profile" className="btn btn-secondary mt-4">Edit profile</Link>
      )}

      {/* Written reviews from people they've hosted or stayed with. */}
      <section className="mt-10">
        <h2 className="text-[1.25rem] font-semibold tracking-[-0.015em] border-t border-line pt-5">
          Reviews{reviews.length > 0 && <span className="text-ink-muted font-normal"> · {reviews.length}</span>}
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">No reviews yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {reviews.map((r) => (
              <article key={r.id} className="card p-4">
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
      </section>

      {places.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[1.25rem] font-semibold tracking-[-0.015em] border-t border-line pt-5">Sharing</h2>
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
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
