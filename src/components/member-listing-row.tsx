import { ListingPhotograph } from "@/components/listing-photograph";
import Link from "next/link";
import { compactDateRange } from "@/lib/dates";
import { photoUrl } from "@/lib/photos";
import type { Block } from "@/lib/matching";

export function MemberListingRow({ href, title, location, periods, price, preferences, locale, cover }: {
  href: string;
  title: string;
  location: string;
  periods: Block[];
  price?: string | null;
  preferences?: string;
  locale: "en" | "de";
  cover?: string | null;
}) {
  const first = periods[0];
  const more = periods.length - 1;
  const de = locale === "de";
  return (
    <li>
      <Link href={href} className="group/profile-post flex min-h-11 items-center gap-2.5 py-3 sm:gap-4">
        {cover !== undefined && (
          <span className="w-[30%] max-w-36 shrink-0 border border-line bg-paper p-1 pb-1.5 shadow-sm">
            {cover ? (
              <ListingPhotograph src={photoUrl(cover, 400)} locale={locale} className="block aspect-[4/3] w-full object-cover" />
            ) : <span aria-hidden="true" className="block aspect-[4/3] bg-petrol-tint" />}
          </span>
        )}
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="display block text-lg font-medium leading-tight underline-offset-2 group-hover/profile-post:underline group-focus-visible/profile-post:underline">{title}</span>
          <span className="mt-1 block text-sm leading-snug text-ink-muted">{location}</span>
          {first && (
            <span className="mt-1 block text-sm leading-snug text-petrol">
              {compactDateRange(first.startDay, first.endDay, locale)}
              {more > 0 && (de ? ` · +${more} weitere` : ` · +${more} more ${more === 1 ? "period" : "periods"}`)}
            </span>
          )}
          {preferences && <span className="mt-1 block text-xs text-ink-muted">{preferences}</span>}
          {price && <span className="mt-1 block text-sm font-medium leading-snug">{price}</span>}
        </span>
        <span aria-hidden="true" className="shrink-0 text-xl text-petrol">›</span>
      </Link>
    </li>
  );
}
