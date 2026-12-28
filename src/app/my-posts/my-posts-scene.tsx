import type { ReactNode } from "react";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { MyPostsAnimation } from "./my-posts-animation";

const sections = {
  offer: {
    title: "Homes you’re sharing",
    headline: "An open door.",
    introduction: "Have a place to share? Let the community know.",
    action: "Share a home",
  },
  search: {
    title: "Homes you’re looking for",
    headline: "A place to call home.",
    introduction: "Let the community know what you're looking for.",
    action: "Post your search",
  },
};

export function MyPostsScene({ kind, populated, children }: {
  kind: keyof typeof sections;
  populated: boolean;
  children: ReactNode;
}) {
  const copy = sections[kind];
  const titleId = `my-posts-${kind}`;
  const action = <PublishingQuickStart kind={kind} className="btn btn-primary min-h-11">
    {copy.action}
  </PublishingQuickStart>;
  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={titleId} className="v6-h2 text-petrol">{copy.title}</h2>
        {populated && action}
      </div>
      <MyPostsAnimation kind={kind} compact={populated} />
      {!populated && <div className="mt-3 flex flex-col items-start gap-2">
        <h3 className="v6-h3 text-petrol">{copy.headline}</h3>
        <p className="text-sm text-ink-muted">{copy.introduction}</p>
        {action}
      </div>}
      {children}
    </section>
  );
}
