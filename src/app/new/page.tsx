import { PublishingRoute } from "@/components/publishing-route";
import { publishingEntry } from "@/lib/publishing-entry";

export const dynamic = "force-dynamic";
export const metadata = { title: "Share your home · SimbaCasa" };

export default async function NewPostPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const entry = await publishingEntry("offer", await searchParams);
  return <PublishingRoute kind="offer" entry={entry} />;
}
