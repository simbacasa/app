import { isLocalPreviewWithoutDatabase } from "@/lib/env";
import { currentUser } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { notFound } from "next/navigation";

/**
 * The Brand Lab is for review: local development and Vercel previews. It's
 * hidden on the production deployment so sample imagery and fixtures are
 * never presented publicly.
 */
export default async function BrandLabLayout({ children }: { children: React.ReactNode }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const viewer = isLocalPreviewWithoutDatabase() ? null : await currentUser();
  if (viewer && !onboardingReady(viewer)) notFound();
  return <>{children}</>;
}
