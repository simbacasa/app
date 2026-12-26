import { showGroupMemberHint } from "./pilot-flags";

/** The line for new people below the sign-in button. */
export function signInInviteLine(): string {
  return showGroupMemberHint()
    ? "New here? You can apply with an invite from a member or if you’re already in our Telegram group."
    : "New here? Our door opens with an invite from a member. Sign in to apply.";
}
