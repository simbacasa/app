"use server";

import { redirect } from "next/navigation";
import { hqSignIn, hqSignOut } from "@/lib/hq-session";

export async function signInHq(_previous: string | null, form: FormData) {
  let signedIn = false;
  try {
    signedIn = await hqSignIn(form);
  } catch {
    return "Sign-in is unavailable. Try again shortly.";
  }
  if (!signedIn) return "Check your email and password or try again in 15 minutes.";
  redirect("/admin");
}

export async function signOutHq() {
  await hqSignOut();
  redirect("/admin/login");
}
