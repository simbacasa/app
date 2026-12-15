import { CookieSettings } from "@/components/analytics-consent";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function AnalyticsReview({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { lang } = await searchParams;
  return <section className="mx-auto max-w-2xl space-y-4 p-6">
    <h1 className="v6-h1">Analytics consent preview</h1>
    <p>This preview uses a local request collector.</p>
    <CookieSettings de={lang === "de"} />
    <div className="flex flex-wrap gap-3">
      <Link className="v6-link" href={lang === "de" ? "?path=%2Fabout&lang=de" : "?path=%2Fabout"}>About page sample</Link>
      <Link className="v6-link" href="?lang=de">Deutsch</Link>
    </div>
  </section>;
}
