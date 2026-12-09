import { redirect } from "next/navigation";
import { exploreHref } from "@/lib/explore-href";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Who's looking now lives in Explore → People looking; old links keep their filters. */
export default async function PeoplePage({ searchParams }: { searchParams: SearchParams }) {
  redirect(exploreHref("people", await searchParams));
}
