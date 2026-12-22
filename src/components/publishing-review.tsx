import { homeSharingGuidePath } from "@/lib/home-sharing-guide";
import type { ReactNode } from "react";
import type { StickerPreferences } from "@/lib/profile-sticker";
import { Icon, type IconName } from "./v3/kit";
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
            <dt className="flex items-center gap-1.5 font-retro text-sm text-petrol">{icon && <Icon name={icon} className="size-4" />}{label}</dt>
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

export function ReviewPrivacy({ offer }: { offer?: boolean }) {
  return <section className="mt-5 space-y-2 text-sm text-ink-muted">
    <h2 className="v6-h2 text-petrol">Who can see your post?</h2>
    <dl className="space-y-2">
      <div><dt className="font-medium text-petrol">Public visitors</dt><dd>They can explore the globe. A shared link shows a public preview with limited information.</dd></div>
      <div>
        <dt className="font-medium text-petrol">Members with full access</dt>
        <dd>
          {offer ? "They can see your offer, photos and profile. Share your exact address privately when arranging a stay."
            : "They can see your search and profile."}{" "}
          Members need community approval, a verified identity and a completed account setup to view full posts and contact each other on SimbaCasa. Contact is via Telegram where available.
        </dd>
      </div>
      <div><dt className="font-medium text-petrol">Telegram community</dt><dd>City activity summaries can count your post. They share city totals and a link to SimbaCasa.</dd></div>
    </dl>
    <a className="v6-link inline-flex min-h-11 items-center"
      href={`${homeSharingGuidePath}#${offer ? "trust-goes-both-ways" : "safe-home-viewing"}`} target="_blank" rel="noopener noreferrer">
      {offer ? "Home Sharing Guide" : "Viewing tips in the Home Sharing Guide"}
    </a>
  </section>;
}
