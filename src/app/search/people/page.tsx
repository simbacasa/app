import { PeopleView } from "./people-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Share your home · SimbaCasa" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Share your home: post it, and see who's looking. Reached from Explore or the homepage. */
export default async function PeoplePage({ searchParams }: { searchParams: SearchParams }) {
  return <PeopleView raw={await searchParams} />;
}
