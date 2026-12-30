import type { ReactNode } from "react";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { StartRow } from "@/components/start-row";

const sections = {
  offer: {
    title: "Homes you’re sharing",
    question: "Have a place to share?",
    action: "Post your home",
  },
  search: {
    title: "Homes you’re looking for",
    question: "Need a place to stay?",
    action: "Post your search",
  },
};

export type PostKind = keyof typeof sections;

/** The homes or the searches of a member, or the way to a first one. */
export function MyPostsSection({ kind, populated, first = false, children }: {
  kind: PostKind;
  populated: boolean;
  first?: boolean;
  children?: ReactNode;
}) {
  const copy = sections[kind];
  const titleId = `my-posts-${kind}`;
  return (
    <section aria-labelledby={titleId} className={`min-w-0 ${first ? "order-first" : ""}`}>
      <h2 id={titleId} className="v6-h2 text-petrol">{copy.title}</h2>
      {!populated && <div className="py-5">
        <StartRow picture={kind} question={copy.question}>
          <PublishingQuickStart kind={kind} className="btn btn-primary">{copy.action}</PublishingQuickStart>
        </StartRow>
      </div>}
      {children}
    </section>
  );
}
