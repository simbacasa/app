"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { hideInvitationHistoryEntry } from "@/lib/invites";

export async function objectToInvitationVisibility() {
  const user = await requireUser();
  if (user.invitedById) await hideInvitationHistoryEntry(user.id);
  revalidatePath("/profile");
}
