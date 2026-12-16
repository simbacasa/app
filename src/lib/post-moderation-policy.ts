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

export function isHidingReason(value: unknown): value is HidingReason {
  return typeof value === "string" && Object.hasOwn(hidingReasons, value);
}

export class SuspendedPostError extends Error {
  constructor() {
    super("Your post is currently hidden. Contact SimbaCasa if you have questions.");
  }
}
