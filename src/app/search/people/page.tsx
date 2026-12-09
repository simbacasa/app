import { PeopleView } from "./people-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Who's looking · SimbaCasa" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Who's looking: members' home searches, for hosts. Reached from Share a home's pop-up and links. */
export default async function PeoplePage({ searchParams }: { searchParams: SearchParams }) {
  return <PeopleView raw={await searchParams} />;
}
