export const hidingReasons = {
  scam: "Suspected scam or fake listing",
  unauthorised: "Unauthorised rental or subletting",
  commercial: "Commercial holiday accommodation or agency",
  registration: "Missing or invalid legally required registration number",
  authority: "Regulatory or authority request",
  pricing: "Unfair pricing",
  guidelines: "Community guidelines violation",
  unavailable: "Outdated or unavailable listing",
  other: "Other",
} as const;

export type HidingReason = keyof typeof hidingReasons;

/** What the member reads. "Other" uses the reason HQ writes. */
export const reasonForMember: Record<Exclude<HidingReason, "other">, string> = {
  scam: "We couldn’t confirm that this post is genuine.",
  unauthorised: "It looks like the home may be shared without the permission it needs.",
  commercial: "It looks like holiday accommodation or an agency offer. SimbaCasa is for people sharing their own homes.",
  registration: "The registration number this home needs by law is missing or invalid.",
  authority: "We received a request from an authority.",
  pricing: "The price doesn’t look fair to us.",
  guidelines: "It doesn’t follow our House Rules.",
  unavailable: "The home or its dates seem to be out of date.",
};

export function isHidingReason(value: unknown): value is HidingReason {
  return typeof value === "string" && Object.hasOwn(hidingReasons, value);
}

export class SuspendedPostError extends Error {
  constructor() {
    super("Your post is currently hidden. Contact SimbaCasa if you have questions.");
  }
}
