import { redirect } from "next/navigation";
import { PublishingRoute } from "@/components/publishing-route";
import { publishingEntry } from "@/lib/publishing-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Look for a place · SimbaCasa" };

export default async function NewPostPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const entry = await publishingEntry("search", await searchParams);
  if ("redirect" in entry) redirect(entry.redirect);
  return <PublishingRoute kind="search" entry={entry} />;
}
