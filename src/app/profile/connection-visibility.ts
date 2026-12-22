"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { setInvitationConnectionVisibility } from "@/lib/invitation-connections";

export async function changeConnectionVisibility(form: FormData) {
  const choice = form.get("visibility");
  if (choice !== "show" && choice !== "hide") return;
  const viewer = await requireUser();
  await setInvitationConnectionVisibility(viewer, choice === "show");
  revalidatePath("/profile");
  revalidatePath("/members/[id]", "page");
}
