import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { GuestHouseGuide } from "@/components/house-guide/guest";
import { requireMarketplaceAdmission } from "@/lib/access";
import { guestHouseGuide } from "@/lib/house-guide";
import { currentUser, isMember } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "House guide · SimbaCasa" };

export default async function GuestHouseGuidePage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const path = `/experiences/${id.data}/guide`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const guide = await guestHouseGuide(id.data, viewer.id);
  // Switched off, over or never shared: the stay itself says where things stand.
  if (!guide) redirect(`/experiences/${id.data}`);
  return <GuestHouseGuide arrangement={id.data} host={guide.host} place={guide.place} notes={guide.notes} canLeaveNote={guide.started} guestNote={guide.guestNote} />;
}
