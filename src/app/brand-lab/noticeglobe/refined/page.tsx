import { RefinedNoticeGlobe } from "@/components/noticeglobe/refined-noticeglobe";

export default function RefinedNoticeGlobePage({ searchParams }: {
  searchParams: Promise<{ lang?: string; city?: string; type?: string; marker?: string }>;
}) {
  return <RefinedNoticeGlobe searchParams={searchParams} />;
}
