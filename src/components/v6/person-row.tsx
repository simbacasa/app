import Link from "next/link";
import { polaroidFrame, polaroidPhoto } from "./polaroid";
import { Avatar } from "@/components/avatar";
import { formatRange } from "@/lib/dates";
import { formatRate } from "@/lib/pricing";
import { REQUEST_ROOM_LABEL, type HousingRequest } from "@/lib/requests";

/**
 * Someone looking, as a noticeboard entry beside the homes: the person
 * where the photo goes, then what they need. Contact stays on their post.
 */
export function PersonRow({ request: r, member, polaroid = false, footer }: {
  polaroid?: boolean;
  footer?: React.ReactNode;
  request: HousingRequest; member?: { name: string | null; image: string | null };
}) {
  const nights = r.checkOut - r.checkIn;
  const where = r.areas.length > 0 ? `${r.areas.slice(0, 2).join(", ")}, ${r.city}` : r.city;
  return (
    <article className={polaroid ? polaroidFrame : "group block py-5"}>
      <Link href={`/requests/${r.id}`} className="block">
      {polaroid && (
        <span className={polaroidPhoto} aria-hidden="true">
          <Avatar name={member?.name ?? null} image={member?.image ?? null} size="fill" />
        </span>
      )}
      <span className={polaroid ? "mt-3 block" : "flex items-center gap-3"}>
        {!polaroid && member && <Avatar name={member.name} image={member.image} size={48} />}
        <span className="min-w-0">
          {!footer && <span className="block truncate font-medium">{member?.name ?? "A member"}</span>}
          <span className="block truncate text-sm text-ink-muted">{where}</span>
        </span>
      </span>
      <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="public-card-title min-w-0 flex-[1_1_11rem] group-hover:underline underline-offset-4">
          {REQUEST_ROOM_LABEL[r.roomType]}
        </span>
        {r.maxBudgetCents !== null && r.budgetPeriod && (
          <span className="shrink-0 font-semibold tabular-nums">
            <span className="text-sm font-normal text-ink-muted">up to </span>{formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency)}
          </span>
        )}
      </span>
      <span className="mt-1 block text-sm font-medium text-petrol">
        {formatRange(r.checkIn, r.checkOut)} · {nights} {nights === 1 ? "night" : "nights"} · {r.guests} {r.guests === 1 ? "person" : "people"}
      </span>
      </Link>
      {footer && <div className="mt-3">{footer}</div>}
    </article>
  );
}
