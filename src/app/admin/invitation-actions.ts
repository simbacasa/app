"use server";

import { revalidatePath } from "next/cache";
import { setPersonalInvitationsDisabled } from "@/lib/invites";
import { recordHqAudit, requireHqWrite } from "@/lib/hq-session";

export async function changeInvitationAccess(form: FormData) {
  const admin = await requireHqWrite(true);
  const id = form.get("member");
  const mode = form.get("mode");
  if (typeof id !== "string" || (mode !== "enable" && mode !== "disable")) return;
  const reason = form.get("reason");
  if (typeof reason !== "string" || !reason.trim() || reason.length > 500) return;
  if (admin.lane !== "legacy") await recordHqAudit(admin.id, "invitation-" + mode, id, reason.trim());
  await setPersonalInvitationsDisabled(id, mode === "disable");
  revalidatePath("/admin");
}
