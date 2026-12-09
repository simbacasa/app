import { redirect } from "next/navigation";
import { exploreHref } from "@/lib/explore-href";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Search results now live in Explore → Homes; old links keep their search. */
export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  // Old ?tab=people links were the people list.
  redirect(exploreHref(raw.tab === "people" ? "people" : "homes", raw));
}
