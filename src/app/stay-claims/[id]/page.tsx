import { notFound, redirect } from "next/navigation";
import { requireMarketplaceAdmission } from "@/lib/access";
import { fromDayNumber } from "@/lib/dates";
import { currentUser, isMember } from "@/lib/session";
import { claimForMember, claimIsOver, formatClaimPeriods } from "@/lib/stay-claims";
import { StayClaimWindow } from "@/components/stay-claim-window";

export const metadata = { title: "Your stay · SimbaCasa" };

export default async function StayClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const path = `/stay-claims/${encodeURIComponent(id)}`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const claim = await claimForMember(id, viewer.id);
  // The guest took it back or corrected it, so an older message leads to what is open now.
  if (!claim) redirect("/my-posts");
  if (claim.state === "confirmed") redirect(claim.arrangement ? `/experiences/${claim.arrangement}` : "/my-posts");
  const [only] = claim.periods.length === 1 ? claim.periods : [];
  return <StayClaimWindow id={claim.id} asHost={claim.asHost} name={claim.name} image={claim.image} title={claim.title} state={claim.state}
    declinedByHost={claim.declinedByHost} canAskTeam={claim.canAskTeam} openEnded={claim.openEnded} over={claimIsOver(claim.periods)} dates={formatClaimPeriods(claim.periods)}
    change={only ? { startsOn: fromDayNumber(only.startDay), endsOn: only.endDay === null ? "" : fromDayNumber(only.endDay) } : null} />;
}
