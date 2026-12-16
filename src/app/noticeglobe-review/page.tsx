import { notFound } from "next/navigation";
import { LivingNoticeGlobeReview } from "@/components/noticeglobe/living-review";

export default function LivingNoticeGlobePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <LivingNoticeGlobeReview />;
}
