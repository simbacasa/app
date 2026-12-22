import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ExperienceWindow } from "@/components/experience-window";
import { currentUser, isMember } from "@/lib/session";
import { requireMarketplaceAdmission } from "@/lib/access";
import { experienceForParticipant } from "@/lib/home-sharing-experiences";
import { experiencesEnabled } from "@/lib/pilot-flags";
import { formatDay, formatRange, todayInBerlin } from "@/lib/dates";

export const metadata = { title: "Your home-sharing experience · SimbaCasa" };

export default async function ExperiencePage({ params }: { params: Promise<{ id: string }> }) {
  if (!experiencesEnabled()) notFound();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const path = `/experiences/${id.data}`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const experience = await experienceForParticipant(id.data, viewer.id);
  if (!experience) notFound();
  const { other, asHost, own, window, city, periods } = experience;
  const today = todayInBerlin();
  const dates = periods.map(period => ({
    id: period.id,
    label: period.starts_on !== null && period.ends_on !== null ? formatRange(period.starts_on, period.ends_on) : "Dates not recorded",
    cancelled: Boolean(period.cancelled_at),
    upcoming: !period.cancelled_at && period.starts_on !== null && period.starts_on > today,
  }));
  return <ExperienceWindow id={id.data} viewerId={viewer.id} name={other.name} image={other.image} profileSticker={other.profileSticker}
    city={city} dates={dates} asHost={asHost} reviewOpen={Boolean(window?.open && !own?.published_at)}
    reviewDeadline={window ? formatDay(window.deadline) : null}
    reviewOpensOn={window && today < window.end ? formatDay(window.end) : null}
    initial={own ? { answers: own.answers, recommendation: own.recommendation, body: own.body } : undefined}
    published={Boolean(own && (own.published_at || (window && todayInBerlin() >= window.deadline)))}
    reportHref={`/stays/${periods.find(period => !period.cancelled_at)?.id ?? periods[0].id}/feedback?concern=1`} />;
}
