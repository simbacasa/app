/**
 * Settings for the First Pride pilot (Sprint 1). Server-only: read from the
 * environment on each call, so a redeploy with a changed variable is enough.
 *
 * Defaults are chosen so that deploying this code changes as little as
 * possible silently, except where the audit found an unsafe default:
 *
 *  ID_UPLOADS_PAUSED            default: paused. No new ID document or selfie
 *                               uploads until storage, access and deletion are
 *                               approved (P0-C). Set "false" to reopen.
 *  ID_CHECK_REQUIRED_TO_PUBLISH default: required (the current production rule
 *                               is NOT silently removed). Set "false" for the
 *                               pilot only once DEC-2 is decided.
 *  REVIEWS_ENABLED              default: off. Reputation is TBD (P0-F); review
 *                               data is kept, just not shown or requested.
 *  INTRODUCTIONS_ENABLED        default: off. Bot-mediated introductions
 *                               prototype (P0-H); test bot and group only.
 */
const flag = (name: string) => (process.env[name] ?? "").trim().toLowerCase();

export function idUploadsPaused(): boolean {
  return flag("ID_UPLOADS_PAUSED") !== "false";
}

export function idCheckRequiredToPublish(): boolean {
  return flag("ID_CHECK_REQUIRED_TO_PUBLISH") !== "false";
}

export function reviewsEnabled(): boolean {
  return flag("REVIEWS_ENABLED") === "true";
}

export function introductionsEnabled(): boolean {
  return flag("INTRODUCTIONS_ENABLED") === "true";
}

/** The plain message shown wherever an ID upload would have been offered. */
export const ID_UPLOADS_PAUSED_MESSAGE =
  "ID checks are paused during the First Pride pilot while we finish how ID documents are stored, "
  + "who can see them and how they are deleted. We aren't collecting new ID photos for now.";
