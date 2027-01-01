import { notFound, redirect } from "next/navigation";
import { HouseGuideEditor } from "@/components/house-guide/editor";
import { requireMarketplaceAdmission } from "@/lib/access";
import { todayInBerlin } from "@/lib/dates";
import { listMemberArrangements } from "@/lib/home-sharing-experiences";
import { hostHouseGuide } from "@/lib/house-guide";
import { currentUser, isMember } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "House guide · SimbaCasa" };

export default async function HouseGuidePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const path = `/listing/${id}/guide`;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(user, path);
  if (!isMember(user) || user.isBanned) notFound();
  const home = await hostHouseGuide(id, user.id);
  if (!home) notFound();
  const today = todayInBerlin();
  const stays = (await listMemberArrangements(user.id, true)).filter(stay => stay.as_host && stay.listing_id === id && stay.other_name && !stay.denied
    && stay.cancelled < stay.periods && stay.dates.some(({ ends_on: end }) => end === null || end >= today))
    .map(stay => ({ id: stay.id, name: stay.other_name! }));
  return <HouseGuideEditor listingId={id} title={home.title} care={home.details?.care ?? []} initial={home.notes} back="/my-posts" stays={stays} />;
}
