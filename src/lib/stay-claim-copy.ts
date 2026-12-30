/** What the guest reads right after naming a home. Shared with the browser, so nothing else belongs in here. */
export function claimNote(claim: { kind: "asked" | "waiting" | "recorded"; host: string }) {
  return claim.kind === "recorded" ? `${claim.host} has already recorded this stay. You’ll find it in My Posts or, once it’s over, on your profile.`
    : claim.kind === "waiting" ? "You’ve already told us about this stay. You’ll find it in My Posts."
    : `We’ve asked ${claim.host} to confirm your stay and we’ll let you know.`;
}
