import { notFound, redirect } from "next/navigation";
import { requireMarketplaceAdmission } from "@/lib/access";
import { fromDayNumber } from "@/lib/dates";
import { currentUser, isMember } from "@/lib/session";
import { outcomeQuestion } from "@/lib/post-outcomes";
import { OutcomeWindow } from "@/components/outcome-window";

export const metadata = { title: "Did you find someone? · SimbaCasa" };

export default async function FoundPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ answer?: string }> }) {
  const [{ id }, { answer }] = await Promise.all([params, searchParams]);
  const path = `/found/${encodeURIComponent(id)}${answer === "no" ? "?answer=no" : ""}`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const question = await outcomeQuestion(id, viewer.id);
  if (!question) notFound();
  if (question.answer === "yes") redirect("/my-listings");
  return <OutcomeWindow id={question.id} kind={question.kind} title={question.title} city={question.city} saidNo={question.answer === "no"} sayNo={answer === "no"}
    dates={{ startsOn: fromDayNumber(question.startDay), endsOn: fromDayNumber(question.endDay) }} />;
}
