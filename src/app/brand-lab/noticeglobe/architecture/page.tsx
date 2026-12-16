import { notFound } from "next/navigation";
import { ArchitectureReview } from "@/components/noticeglobe/architecture-review";

export default function ArchitectureReviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ArchitectureReview />;
}
