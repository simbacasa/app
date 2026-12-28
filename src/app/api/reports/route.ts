import { readSupportBody } from "@/lib/support-request-body";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { getDb } from "@/db";
import { listings, reports, reviews, users } from "@/db/schema";
import { reportSchema } from "@/lib/validation";
import { requireUser, authErrorResponse } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { liveOfferFilter } from "@/lib/post-discovery";
import { getActiveSearchForDetail } from "@/lib/requests";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { allowSupportSubmission } from "@/lib/support-rate";
import { addToReport } from "@/lib/report-follow-up";
import { publishedExperiences } from "@/lib/home-sharing-experiences";
import { notifySupport } from "@/lib/support-notifications";

const memberReport = z.object({
  kind: z.literal("member"), memberId: z.string().trim().min(1).max(128), details: z.string().trim().min(1).max(1000),
});
const reviewReport = z.object({
  kind: z.literal("review"), reviewId: z.number().int().min(1).max(2_147_483_647), details: z.string().trim().min(1).max(1000), stayDenied: z.boolean().default(false),
});
const schema = z.union([memberReport, reviewReport, reportSchema]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!applicationFormOrigin(request) || !onboardingReady(user)) {
      return Response.json({ error: "Reporting is available to activated members." }, { status: 403 });
    }
    const parsed = schema.safeParse(await readSupportBody(request));
    if (!parsed.success) return Response.json({ error: "Invalid report." }, { status: 400 });

    const input = parsed.data;
    const db = getDb();
    const [post] = input.kind === "offer"
      ? await db.select({ owner: listings.hostId }).from(listings).innerJoin(users, eq(users.id, listings.hostId))
        .where(and(eq(listings.id, input.listingId), liveOfferFilter()))
      : input.kind === "search"
        ? [await getActiveSearchForDetail(input.listingId).then(post => post ? { owner: post.seekerId } : null)]
      : input.kind === "review"
        // Only the person it is about, once it's visible.
        ? (await publishedExperiences(user.id)).filter(review => review.id === input.reviewId).map(review => ({ owner: review.author_id }))
        : await db.select({ owner: users.id }).from(users)
          .where(and(eq(users.id, input.memberId), eq(users.memberStatus, "member"), eq(users.isBanned, false)));
    if (!post || post.owner === user.id) return Response.json({ error: "Unknown report target." }, { status: 404 });

    const stayDenied = input.kind === "review" && input.stayDenied;
    // Whether the stay took place has to be clear before anyone reads on.
    const hideReview = (tx: Pick<typeof db, "update">) => input.kind === "review"
      ? tx.update(reviews).set({ hiddenAt: new Date() }).where(eq(reviews.id, input.reviewId)) : null;
    const target = input.kind === "offer" ? eq(reports.listingId, input.listingId)
      : input.kind === "search" ? eq(reports.requestId, input.listingId)
      : input.kind === "review" ? eq(reports.reviewId, input.reviewId)
      : and(eq(reports.memberReport, true), eq(reports.reportedMemberId, post.owner!));
    const previous = and(eq(reports.reporterId, user.id), target);
    const [existing] = await db.select().from(reports).where(previous);
    const next = { category: "category" in input ? input.category : null, details: input.details };
    const withNew = (report: typeof reports.$inferSelect) =>
      addToReport(report, next, input.kind === "offer" || input.kind === "search" ? input.kind : undefined, new Date());
    if (existing && !withNew(existing)) return Response.json({ ok: true });
    if (!await allowSupportSubmission(request, `account:${user.id}`, "report")) {
      return Response.json({ error: "Too many reports. Please try again later." }, { status: 429 });
    }
    if (existing) {
      const updated = await db.transaction(async tx => {
        const [report] = await tx.select().from(reports).where(previous).for("update");
        const changed = report && withNew(report);
        if (!changed) return false;
        await tx.update(reports).set({ ...changed, status: "open", resolvedAt: null, inProgress: false, notificationQueued: true, notifiedAt: null,
          stayDenied: report.stayDenied || stayDenied,
          ...(report.status === "open" ? {} : { writerQuestion: null, writerAskedAt: null, writerSide: null }) })
          .where(eq(reports.id, report.id));
        // Only the first time: HQ has already looked into it after that.
        if (stayDenied && !report.stayDenied) await hideReview(tx);
        return true;
      });
      if (updated) after(() => notifySupport("report", existing.id).catch(() => undefined));
      return Response.json({ ok: true });
    }
    const [saved] = await db.transaction(async tx => {
      const added = await tx.insert(reports).values({
        reporterId: user.id,
        reportedMemberId: post.owner,
        listingId: input.kind === "offer" ? input.listingId : null,
        requestId: input.kind === "search" ? input.listingId : null,
        stayDenied,
        reviewId: input.kind === "review" ? input.reviewId : null,
        memberReport: input.kind === "member",
        category: next.category,
        reason: input.details,
        createdAt: Date.now(),
        notificationQueued: true,
      }).onConflictDoNothing().returning({ id: reports.id });
      if (added.length && stayDenied) await hideReview(tx);
      return added;
    });

    if (saved) after(() => notifySupport("report", saved.id).catch(() => undefined));
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
