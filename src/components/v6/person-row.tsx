import Link from "next/link";
import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { compactDateRange } from "@/lib/dates";
import { formatRate } from "@/lib/pricing";
import { requestPeriods } from "@/lib/request-periods";
import { REQUEST_ROOM_LABEL, type HousingRequest, type listMemberSearches } from "@/lib/requests";
import { Avatar } from "@/components/avatar";
import { VerifiedMark } from "@/components/brand/trust";
import { PreviewContactRow } from "@/components/member-contact-row";
import { Icon } from "@/components/v3/kit";
import { polaroidGridCard, previewLocation, previewTitle } from "./polaroid";

type SearchMember = Awaited<ReturnType<typeof listMemberSearches>>[number]["member"];

/** A public search preview. Identity is rendered only for viewers who can see it. */
export function PersonRow({ request, member, viewer, href = `/requests/${request.id}`, locale = "en" }: {
  request: HousingRequest;
  member: SearchMember;
  viewer: User | null;
  href?: string;
  locale?: "en" | "de";
}) {
  const identity = canSeeNames(viewer) ? member : null;
  const name = identity?.name?.trim().split(/\s+/)[0];
  const where = [...request.areas, request.city].join(", ");
  const [first, ...morePeriods] = requestPeriods(request);
  const nights = first.endDay - first.startDay;
  const dates = compactDateRange(first.startDay, first.endDay, locale);
  const budget = request.maxBudgetCents !== null && request.budgetPeriod
    ? formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency)
    : null;

  const introduction = (
    <>
      <span className="block w-20 shrink-0 border border-line bg-paper px-1 pt-1 pb-2.5 shadow-sm lg:w-24">
        <span className="block aspect-square overflow-hidden">
          <Avatar name={identity?.name ?? null} image={identity?.image ?? null} size="fill" />
        </span>
      </span>
      <span className="block min-w-0">
        <span className="block truncate text-xs text-ink-muted">Looking for a home</span>
        <span className="display block truncate text-2xl leading-tight underline-offset-2 group-hover/search-member:underline group-focus-visible/search-member:underline">
          {name || "A member"}
        </span>
        <span className="mt-1 block h-5">
          {identity?.idChecked && <VerifiedMark label="Verified member" />}
        </span>
      </span>
    </>
  );

  return (
    <article className={polaroidGridCard}>
      {identity ? (
        <Link href={`/members/${identity.id}`} className="group/search-member flex min-w-0 items-center gap-3">
          {introduction}
        </Link>
      ) : (
        <div className="flex min-w-0 items-center gap-3">{introduction}</div>
      )}

      <Link href={href} className="group/listing-link mt-3 block min-w-0">
        <span className={previewTitle}>
          {request.roomType === "whole_flat" ? "Entire apartment" : REQUEST_ROOM_LABEL[request.roomType]}
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5">
          <Icon name="pin" className="size-4 shrink-0 text-petrol" />
          <span className={previewLocation}>{where}</span>
        </span>
        <span className="mt-1 flex min-w-0 items-start gap-1.5 text-sm text-petrol">
          <Icon name="calendar" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">
            <span className="block h-[1lh] truncate">{dates} · {nights} {nights === 1 ? "night" : "nights"}</span>
            <span className="block h-[1lh] truncate text-xs text-ink-muted">
              {morePeriods.length > 0 && `+ ${morePeriods.length} more ${morePeriods.length === 1 ? "period" : "periods"}`}
            </span>
          </span>
        </span>
        <span className="mt-1 block h-[1lh] truncate text-sm text-ink-muted">
          {request.guests} {request.guests === 1 ? "person" : "people"}
          {budget && <> · <span className="font-semibold text-ink">Up to {budget}</span></>}
        </span>
      </Link>

      <div className="mt-auto pt-3">
        <div className="grid min-h-11 grid-cols-[minmax(0,1fr)_fit-content(58%)] items-center gap-2 border-t border-line pt-1.5">
          <Link href={href} className="v6-link inline-flex min-h-11 w-fit items-center whitespace-nowrap text-sm">View search ›</Link>
          <div className="preview-member-action flex min-h-11 min-w-0 items-center justify-end text-right">
            <PreviewContactRow actionsOnly complete kind="search" listingId={request.id} member={member} viewer={viewer} locale={locale} />
          </div>
        </div>
      </div>
    </article>
  );
}
