import { notFound } from "next/navigation";

/**
 * The Brand Lab is for review: local development and Vercel previews. It's
 * hidden on the production deployment so sample imagery and fixtures are
 * never presented publicly.
 */
export default function BrandLabLayout({ children }: { children: React.ReactNode }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <>{children}</>;
}
