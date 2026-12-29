import { readSupportBody } from "@/lib/support-request-body";
import { z } from "zod";
import { after } from "next/server";
import { getDb } from "@/db";
import { supportRequests } from "@/db/schema";
import { currentUser } from "@/lib/session";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { supportContexts, supportTopicKeys } from "@/lib/support-topics";
import { allowSupportSubmission } from "@/lib/support-rate";
import { notifySupport } from "@/lib/support-notifications";
import { passesBotCheck } from "@/lib/bot-check";
import { botCheckFailed } from "@/lib/bot-check-copy";
import { reportError } from "@/lib/report-error";

const submission = z.object({
  id: z.uuid(),
  topic: z.enum(supportTopicKeys),
  message: z.string().trim().min(1).max(3000),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  context: z.enum(supportContexts).optional(),
  website: z.string().max(200).optional(),
  botCheck: z.string().max(2048).optional(),
});

export async function POST(request: Request) {
  if (!applicationFormOrigin(request)) return Response.json({ error: "Reload the page and try again." }, { status: 403 });
  const parsed = submission.safeParse(await readSupportBody(request));
  if (!parsed.success) return Response.json({ error: "Choose a topic and enter a message and valid email address." }, { status: 400 });
  const { id, topic, message, email, context, website, botCheck } = parsed.data;
  if (website) return Response.json({ ok: true });
  try {
    const user = await currentUser();
    const db = getDb();
    if (await db.query.supportRequests.findFirst({ columns: { id: true }, where: (entry, { eq }) => eq(entry.id, id) })) {
      return Response.json({ ok: true });
    }
    if (!await passesBotCheck(botCheck)) return Response.json({ error: botCheckFailed }, { status: 403 });
    if (!await allowSupportSubmission(request, user ? `account:${user.id}` : `email:${email}`, "contact")) {
      return Response.json({ error: "Too many messages. Please try again later." }, { status: 429 });
    }
    const [saved] = await db.insert(supportRequests).values({ id, topic, message, replyEmail: email,
      accountId: user?.id, context }).onConflictDoNothing().returning({ id: supportRequests.id });
    if (saved) after(() => notifySupport("contact", saved.id).catch(() => undefined));
    return Response.json({ ok: true });
  } catch (error) {
    reportError(error, "Contact form");
    return Response.json({ error: "We couldn’t send your message. Please try again." }, { status: 500 });
  }
}

export async function GET() {
  const user = await currentUser();
  return Response.json({ email: user?.accountEmail ?? null }, { headers: { "Cache-Control": "private, no-store" } });
}
