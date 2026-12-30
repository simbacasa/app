import styles from "./guide.module.css";

/** A part of the guide: an opening sentence, short points or both. */
export type GuideText = { id?: string; title: string; body?: string; points?: string[]; groups?: GuideText[] };

export function Points({ items }: { items: readonly string[] }) {
  return <ul className={styles.points}>{items.map(item => <li key={item}>{item}</li>)}</ul>;
}

export function GuideTextBody({ body, points }: Pick<GuideText, "body" | "points">) {
  return <>
    {body && <p>{body}</p>}
    {points && <Points items={points} />}
  </>;
}
