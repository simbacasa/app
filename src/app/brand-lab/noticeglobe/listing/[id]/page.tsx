import Link from "next/link";
import { notFound } from "next/navigation";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { cities, reviewDates, sampleActivity } from "@/components/noticeglobe/fixtures";
import { compactDateRange } from "@/lib/dates";
import styles from "@/components/noticeglobe/noticeglobe.module.css";

export default async function FictionalListing({ params, searchParams }: { params: Promise<{id:string}>; searchParams: Promise<{review?:string; lang?:string}> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { id } = await params;
  const query = await searchParams;
  const index = sampleActivity.findIndex(entry => entry.id === id);
  const item = sampleActivity[index];
  if (!item) notFound();
  const { startDay, endDay } = reviewDates(index);
  const dates = query.review ? compactDateRange(startDay, endDay, query.lang === "de" ? "de" : "en") : item.dates;
  return <section className={styles.shell} style={{ maxWidth: 620 }}>
    <Link href={query.review ? "/brand-lab/noticeglobe/refined" : "/brand-lab/noticeglobe"} className="v6-link min-h-11 inline-flex items-center font-retro">‹ Back to the NoticeGlobe</Link>
    <div className={styles.preview}>
      <WindowTitleBar label="Fictional listing · local prototype" />
      <article className={styles.card}>
        <div className={`${styles.photo} ${item.image.includes("/avatars/") ? styles.lion : ""}`}><img src={item.image} alt="" /></div>
        <h1 className="v6-h2">{item.title}</h1>
        <p>{cities[item.city].label}</p>
        <p>{dates}</p>
        <strong>{item.kind === "search" ? "Up to " : ""}{item.price}</strong>
        <p>{item.description}</p>
      </article>
    </div>
  </section>;
}
