import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { explorePublishingCopy } from "@/lib/explore-copy";

export function PublishInvitation({ kind, prefill, locale = "en" }: {
  kind: "search" | "offer";
  prefill?: string;
  locale?: keyof typeof explorePublishingCopy;
}) {
  const copy = explorePublishingCopy[locale];
  return (
    <section className="mt-4 max-w-xl border-t border-line pt-4">
      <h3 className="font-semibold">{kind === "search" ? copy.noHomeTitle : copy.noGuestTitle}</h3>
      <p className="mt-1 text-sm text-ink-muted">{kind === "search" ? copy.noHomeBody : copy.noGuestBody}</p>
      <PublishingQuickStart kind={kind} prefill={prefill} className="v6-link post-category-link inline-flex min-h-11 items-center gap-1.5 text-sm">
        <span aria-hidden="true">+</span>{copy[kind]}
      </PublishingQuickStart>
    </section>
  );
}
