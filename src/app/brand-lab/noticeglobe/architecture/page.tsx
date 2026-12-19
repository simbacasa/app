import { notFound } from "next/navigation";
import { ArchitectureReview } from "@/components/noticeglobe/architecture-review";

export default async function ArchitectureReviewPage({ searchParams }: { searchParams: Promise<{ all?: string; blind?: string; seasons?: string; winter?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  return <ArchitectureReview initialCollection={params.all !== undefined} initialStudy={params.blind !== undefined} initialBlindSeasons={params.seasons !== undefined} initialWinter={params.winter !== undefined} />;
}
