import Link from "next/link";
import { formatRange } from "@/lib/dates";
import { PostKind } from "./post-kind";
import { SunRays } from "./brand/sun-rays";

/**
 * A home search: someone introducing themselves and what they need.
 *
 * The counterpart of the listing card, at the same weight: same frame, same
 * 4:3 picture slot (the person instead of the home), same title size, the
 * budget where the price goes, dates in the same petrol line. People before
 * properties: a search is a person, so the picture is them.
 */
export interface HomeSearchCardProps {
  href?: string;
  member?: { name: string | null; image: string | null; idChecked?: boolean };
  city: string;
  checkIn: number;
  checkOut: number;
  guests: number;
  roomLabel: string;
  budget?: string | null;
  note?: string | null;
  areas?: string[];
  needs?: string[];
  aside?: React.ReactNode;
  /** Management screens use the interface title style. */
  editorialTitle?: boolean;
  /** Actions under the card (the author's own controls). */
  footer?: React.ReactNode;
}

export function HomeSearchCard({
  href, member, city, checkIn, checkOut, guests, roomLabel, budget, note, areas = [], needs = [], aside, footer, editorialTitle = true,
}: HomeSearchCardProps) {
  const nights = checkOut - checkIn;
  const name = member?.name ?? "A member";
  const body = (
    <>
      {member && <Portrait name={name} image={member.image} />}
      <div className={`min-w-0 flex-1 p-4 ${member ? "sm:p-0 sm:pt-1 sm:pr-2" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <PostKind kind="search" />
          {aside}
        </div>
        <div className={`mt-1.5 flex items-start justify-between gap-x-3 ${editorialTitle ? "flex-wrap gap-y-1" : ""}`}>
          <h3 className={editorialTitle ? "public-card-title min-w-0 flex-[1_1_11rem]" : "text-title font-semibold tracking-[-0.01em]"}>
            {roomLabel} in {city}
          </h3>
          {budget && (
            <span className="shrink-0 whitespace-nowrap text-title font-medium tabular-nums">
              <span className="text-ink-muted text-sm font-normal">up to </span>{budget}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-petrol font-medium">
          {formatRange(checkIn, checkOut)} · {nights} {nights === 1 ? "night" : "nights"} · {guests} {guests === 1 ? "person" : "people"}
        </p>
        {note && (
          <p className="display mt-2 text-[1.0625rem] leading-snug text-ink line-clamp-2">
            <em>“{note}”</em>
          </p>
        )}
        {(areas.length > 0 || needs.length > 0) && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {areas.map((a) => <span key={a} className="badge bg-paper text-ink-muted border border-line">{a}</span>)}
            {needs.map((n) => <span key={n} className="badge bg-petrol-tint text-petrol-deep">{n}</span>)}
          </div>
        )}
        {member && (
          <p className="mt-3 text-xs text-ink-muted">
            Posted by <span className="font-medium text-ink">{member.name?.trim() || "a member"}</span>
          </p>
        )}
      </div>
    </>
  );

  return (
    <article className="card overflow-hidden hover:border-ink-muted transition-colors">
      {href ? (
        <Link href={href} className="block sm:flex sm:gap-5 sm:p-3">{body}</Link>
      ) : (
        <div className="block sm:flex sm:gap-5 sm:p-3">{body}</div>
      )}
      {footer && <div className="border-t border-line px-4 py-3 sm:px-3">{footer}</div>}
    </article>
  );
}

/** The person's photo, or their initial under a quiet slice of sun. */
function Portrait({ name, image }: { name: string; image: string | null }) {
  const cls = "relative overflow-hidden shrink-0 aspect-[3/2] w-full border-b border-line " +
    "sm:aspect-[4/3] sm:w-44 sm:rounded-md sm:border v3-thumb";
  if (image) {
    return (
      <div className={cls}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="size-full object-cover" loading="lazy" />
      </div>
    );
  }
  return (
    <div className={`${cls} bg-petrol-tint grid place-items-center`}>
      <SunRays className="absolute -right-1/4 -bottom-1/3 w-[85%] text-petrol/10" />
      <span className="display relative text-[3.25rem] leading-none text-petrol">
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    </div>
  );
}
