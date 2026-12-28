import { after } from "next/server";
import { z } from "zod";
import { reviewRemovalReasons, SIDE_MAX, type ReviewRemovalReason } from "@/lib/experience-questions";
import { requireHqWrite } from "@/lib/hq-session";
import { askWriter, decideReviewReport } from "@/lib/review-reports";

const report = z.coerce.number().int().min(1).max(2_147_483_647);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ask"), report, question: z.string().trim().min(1).max(SIDE_MAX) }),
  z.object({ action: z.literal("keep"), report }),
  z.object({ action: z.literal("remove"), report, reason: z.enum(Object.keys(reviewRemovalReasons) as [ReviewRemovalReason, ...ReviewRemovalReason[]]) }),
]);

export async function POST(request: Request) {
  let admin: Awaited<ReturnType<typeof requireHqWrite>>;
  try { admin = await requireHqWrite(true); } catch { return new Response(null, { status: 403 }); }
  const input = schema.safeParse(Object.fromEntries(await request.formData()));
  if (!input.success) return new Response("Check your question or choose a reason.", { status: 400 });
  const data = input.data;
  const tell = data.action === "ask" ? await askWriter(data.report, data.question, admin.id)
    : await decideReviewReport(data.report, data.action === "remove" ? data.reason : null, admin.id);
  if (!tell) return new Response("Someone already dealt with that. Reload the page.", { status: 409 });
  after(tell);
  return new Response(null, { status: 303, headers: { Location: "/admin?view=reports" } });
}
