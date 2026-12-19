import { applicationFormOrigin } from "@/lib/application-form-origin";
import { diditSandboxConfig } from "@/lib/didit-sandbox";
import { withdrawSandboxEvidence } from "@/lib/identity-provider";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const config = diditSandboxConfig();
  if (!config) return new Response(null, { status: 404 });
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user || !config.testers.has(user.id)) return new Response(null, { status: 403 });
  const de = (await request.formData()).get("lang") === "de";
  const ids = await withdrawSandboxEvidence(user.id);
  if (ids.length) await processDeletionCleanup(ids);
  return Response.redirect(new URL(de ? "/verify?lang=de" : "/verify", origin), 303);
}
