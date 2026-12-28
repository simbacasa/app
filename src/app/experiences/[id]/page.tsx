import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ExperienceWindow } from "@/components/experience-window";
import { currentUser, isMember } from "@/lib/session";
import { requireMarketplaceAdmission } from "@/lib/access";
import { experienceForParticipant, publishedPair } from "@/lib/home-sharing-experiences";
import { openWriterQuestion } from "@/lib/review-reports";
import { formatDay, formatRange, fromDayNumber, todayInBerlin } from "@/lib/dates";

export const metadata = { title: "Your home-sharing experience · SimbaCasa" };

export default async function ExperiencePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ wrong?: string }> }) {
  const [route, { wrong }] = await Promise.all([params, searchParams]);
  const id = z.uuid().safeParse(route.id);
  if (!id.success) notFound();
  const path = `/experiences/${id.data}${wrong === "1" ? "?wrong=1" : ""}`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const experience = await experienceForParticipant(id.data, viewer.id);
  if (!experience) notFound();
  const { other, available, asHost, own, window, city, periods, denied, free } = experience;
  const [reviews, question] = await Promise.all([publishedPair(id.data, viewer.id, other.id), own ? openWriterQuestion(id.data, viewer.id) : null]);
  const today = todayInBerlin();
  const dates = periods.map(period => ({
    id: period.id,
    label: period.starts_on !== null && period.ends_on !== null ? formatRange(period.starts_on, period.ends_on)
      : period.starts_on !== null ? `From ${formatDay(period.starts_on)}` : "Dates not recorded",
    cancelled: Boolean(period.cancelled_at),
    canCancel: !period.cancelled_at && !period.denied && period.starts_on !== null && period.starts_on >= today,
    change: !period.cancelled_at && !period.denied && period.starts_on !== null && (period.ends_on === null || period.ends_on > today) ? {
      startsOn: fromDayNumber(period.starts_on), endsOn: period.ends_on === null ? "" : fromDayNumber(period.ends_on),
      earliestEnd: fromDayNumber(Math.max(today, period.starts_on + 1)),
    } : null,
  }));
  const applicable = periods.filter(period => !period.cancelled_at);
  const started = applicable.some(period => period.starts_on === null || period.starts_on <= today);
  return <ExperienceWindow id={id.data} viewerId={viewer.id} profileHref={available && other.id ? `/members/${encodeURIComponent(other.id)}` : null} name={other.name} image={other.image} profileSticker={other.profileSticker}
    city={city} dates={dates} asHost={asHost} reviewOpen={Boolean(window?.open && !own?.published_at && available)}
    denied={denied} canDeny={applicable.length > 0 && !own && !periods.some(period => period.hq_confirmed_at) && (!asHost || started) && !(window && today >= window.deadline)}
    available={available} askWhatsWrong={wrong === "1"} free={free.flatMap(period => period.nights.map(night => formatRange(night.startDay, night.endDay)))}
    rented={asHost && periods.some(period => period.open_ended)}
    reviewDeadline={window ? formatDay(window.deadline) : null}
    reviewOpensOn={window && today < window.end ? formatDay(window.end) : null}
    initial={own ? { answers: own.answers, recommendation: own.recommendation, body: own.body } : undefined}
    published={Boolean(own && !denied.other && (own.published_at || (window && todayInBerlin() >= window.deadline)))}
    reviews={reviews} ownHidden={Boolean(own?.hidden_at)} question={question}
    reportHref={!other.id ? null : `/stays/${periods.find(period => !period.cancelled_at)?.id ?? periods[0].id}/feedback?concern=1`} />;
}
