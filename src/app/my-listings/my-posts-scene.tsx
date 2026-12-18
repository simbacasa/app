import type { ReactNode } from "react";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import styles from "./my-posts-scene.module.css";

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
  return (
    <section aria-labelledby={titleId} className="min-w-0 border border-line-strong bg-paper p-3 shadow-[2px_3px_0_var(--color-line-strong)] sm:p-4">
      <h2 id={titleId} className="v6-h2 mb-3 text-petrol">{copy.title}</h2>
      <div aria-hidden="true" className={`${styles.scene} ${styles[kind]} ${populated ? styles.compact : ""}`}>
        {kind === "search" && <>
          <span className={styles.cloud} />
          <span className={`${styles.cloud} ${styles.second}`} />
          <span className={styles.skyline} />
        </>}
        <span className={styles.ground} />
        <div className={styles.set}>
          {kind === "offer" ? <>
            <span className={styles.wall} />
            <span className={styles.light} />
            <span className={styles.plant} />
            <span className={styles.doorway}><span className={styles.door} /></span>
          </> : (
            <div className={styles.board}>
              {[styles.p1, styles.p2, styles.p3, styles.p4, styles.p5].map(position => (
                <span key={position} className={`${styles.paper} ${position}`} />
              ))}
            </div>
          )}
          <span className={styles.pet}><span className={styles.sprite} /></span>
          {kind === "search" && <span className={styles.magnifier} />}
        </div>
      </div>
      <div className={populated
        ? "mt-3 flex flex-wrap items-center justify-between gap-2"
        : "flex flex-col items-center gap-2 px-1 pb-1 pt-3 text-center sm:pt-4"}>
        <h3 className="v6-h2 text-petrol">{copy.headline}</h3>
        {!populated && <p className="max-w-[35ch] text-sm text-ink-muted">{copy.introduction}</p>}
        <PublishingQuickStart kind={kind} className="btn btn-primary min-h-11">
          {copy.action}
        </PublishingQuickStart>
      </div>
      {children}
    </section>
  );
}
