import { notFound } from "next/navigation";
import { NoticeGlobe } from "@/components/noticeglobe/noticeglobe";

export default async function NoticeGlobePage({ searchParams }: { searchParams: Promise<{lang?: string; layout?: string; activity?: string; view?: string}> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const options = await searchParams;
  return <NoticeGlobe de={options.lang === "de"} initialSide={options.layout === "side"} initialBerlin={options.activity === "berlin"} artwork={options.view === "art"} />;
}
