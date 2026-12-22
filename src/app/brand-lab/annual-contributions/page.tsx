import { notFound } from "next/navigation";
import { MembershipPicker } from "@/components/membership-picker";

export default function AnnualContributionReview() {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL_ENV) notFound();
  return <main className="mx-auto max-w-4xl px-4 py-8 pb-24">
    <h1 className="v6-h1 mb-4">Choose your roar.</h1>
    <MembershipPicker contributionPreview />
  </main>;
}
