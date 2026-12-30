import type { ReactNode } from "react";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { NextStep, nextStepTile } from "@/components/next-step-tile";

const sections = {
  offer: {
    title: "Homes you’re sharing",
    introduction: "Have a place to share? Let the community know.",
    question: "Have a place to share?",
    action: "Share a home",
  },
  search: {
    title: "Homes you’re looking for",
    introduction: "Let the community know what you're looking for.",
    question: "Need a place yourself?",
    action: "Post your search",
  },
};

export type PostKind = keyof typeof sections;

/** The homes or the searches of a member, or the way to a first one. */
export function MyPostsSection({ kind, populated, children }: {
  kind: PostKind;
  populated: boolean;
  children?: ReactNode;
}) {
  const copy = sections[kind];
  const titleId = `my-posts-${kind}`;
  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <h2 id={titleId} className="v6-h2 text-petrol">{copy.title}</h2>
      {!populated && <div className="mt-2 flex flex-col items-start gap-3">
        <p className="text-sm text-ink-muted">{copy.introduction}</p>
        <PublishingQuickStart kind={kind} className="btn btn-primary min-h-11">{copy.action}</PublishingQuickStart>
      </div>}
      {children}
    </section>
  );
}

/** For someone who only shares homes or only looks for one: the other kind is one tile. */
export function OtherKindTile({ kind }: { kind: PostKind }) {
  const copy = sections[kind];
  return <PublishingQuickStart kind={kind} className={nextStepTile}>
    <NextStep picture={kind} label={copy.action} question={copy.question} />
  </PublishingQuickStart>;
}
