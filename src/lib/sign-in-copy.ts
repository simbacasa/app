import { showGroupMemberHint } from "./pilot-flags";

/** The line for new people below the sign-in button. */
export function signInInviteLine(): string {
  return showGroupMemberHint()
    ? "New here? Our door opens with an invite from a member or through our Telegram group. Sign in to apply."
    : "New here? Our door opens with an invite from a member. Sign in to apply.";
}
