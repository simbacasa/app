import { notFound } from "next/navigation";
import { QuietPostcardReview } from "@/components/noticeglobe/quiet-postcard-review";

export default function QuietPostcardReviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <QuietPostcardReview />;
}
