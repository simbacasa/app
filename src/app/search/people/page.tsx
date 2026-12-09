import { PeopleView } from "./people-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Find someone to host · SimbaCasa" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Members' open home searches, for hosts. Reached from Explore or Share a home. */
export default async function PeoplePage({ searchParams }: { searchParams: SearchParams }) {
  return <PeopleView raw={await searchParams} />;
}
