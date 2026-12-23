import type { ReactNode } from "react";
import { homeSharingGuidePath } from "@/lib/home-sharing-guide";
import type { StickerPreferences } from "@/lib/profile-sticker";
import type { IconName } from "./v3/kit";
import { ListingFactIcon } from "./listing-info-icon";
import { ProfileSticker } from "./profile-sticker";

export type ReviewMember = { name: string | null; image: string | null; profileSticker: StickerPreferences | null };

export function PublishingReview({ title, media, price, facts, children }: {
  title: string; media?: ReactNode; price?: ReactNode;
  facts: { label: string; value: ReactNode; icon?: IconName }[]; children?: ReactNode;
}) {
  return <article className="space-y-5" data-publishing-review>
    <div className={media ? "grid min-w-0 items-center gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "min-w-0"}>
      {media}
      <header className="min-w-0 space-y-2">
        <h1 className="v6-display break-words text-[clamp(1.7rem,4vw,2.4rem)] leading-tight text-petrol">{title}</h1>
        {price}
      </header>
    </div>
    <section>
      <h2 className="v6-h2 text-petrol">At a glance</h2>
      <dl className="mt-2 grid min-w-0 gap-x-5 gap-y-3 min-[480px]:grid-cols-2">
        {facts.filter(fact => Boolean(fact.value)).map(({ label, value, icon }) => (
          <div className="min-w-0 break-words" key={label}>
            <dt className="flex items-center gap-1.5 font-retro text-sm text-petrol">{icon && <ListingFactIcon name={icon} />}{label}</dt>
            <dd className="mt-0.5 text-sm text-ink-soft">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
    {children}
  </article>;
}

export function ReviewSticker({ member, mini = false }: { member: ReviewMember; mini?: boolean }) {
  const name = member.name?.trim() || "A member";
  return <ProfileSticker name={name} image={member.image} preferences={member.profileSticker}
    size={mini ? "compact" : "full"} className={mini ? undefined : "mx-auto max-w-36 sm:max-w-44"} />;
}

export function ReviewPrivacy({ offer, telegramSharingAvailable, children }: {
  offer?: boolean;
  telegramSharingAvailable?: boolean;
  children?: ReactNode;
}) {
  return <section className="mt-6 space-y-3 text-sm text-ink-muted">
    <h2 className="v6-h2 text-petrol">Who can see your post?</h2>
    <p>
      Your post is visible to signed-in, verified SimbaCasa members.{" "}
      {telegramSharingAvailable
        ? "You can also choose to share it in the relevant Telegram group."
        : "Our Telegram summaries may include it in city totals."}{" "}
      {offer
        ? "Members with matching searches can receive notifications via Telegram or email if they’ve enabled Search Alerts."
        : "If you turn on Search Alerts, you can receive notifications about matching homes via Telegram or email."}
    </p>
    {children}
    <a className="v6-link inline-flex min-h-11 items-center underline"
      href={`${homeSharingGuidePath}#${offer ? "trust-goes-both-ways" : "safe-home-viewing"}`} target="_blank" rel="noopener noreferrer">
      Home Sharing Guide
    </a>
  </section>;
}
