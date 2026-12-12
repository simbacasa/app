"use server";

import { revalidatePath } from "next/cache";
import { setPersonalInvitationsDisabled } from "@/lib/invites";
import { requireAdmin } from "@/lib/session";

export async function changeInvitationAccess(form: FormData) {
  await requireAdmin();
  const id = form.get("member");
  const mode = form.get("mode");
  if (typeof id !== "string" || (mode !== "enable" && mode !== "disable")) return;
  await setPersonalInvitationsDisabled(id, mode === "disable");
  revalidatePath("/admin");
}
