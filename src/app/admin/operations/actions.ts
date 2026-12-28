"use server";

import { redirect } from "next/navigation";
import { recordHqOutcome, requireHqWrite } from "@/lib/hq-session";
import { settleTelegramPost } from "@/lib/telegram-post-check";

export async function checkTelegramPost(form: FormData) {
  const admin = await requireHqWrite(true);
  const post = form.get("post");
  const link = form.get("link");
  const result = typeof post !== "string" || (link !== null && typeof link !== "string") ? "changed"
    : await settleTelegramPost(post, link);
  if (result === "in-group" || result === "posted") await recordHqOutcome(admin.id, `telegram-post-${result}`, post as string);
  redirect(`/admin/operations?${new URLSearchParams({ tab: "telegram", status: "attention", result })}`);
}
