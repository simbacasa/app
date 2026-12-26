/**
 * Settings for the First Pride pilot (Sprint 1). Server-only: read from the
 * environment on each call, so a redeploy with a changed variable is enough.
 *
 * Defaults are chosen so that deploying this code changes as little as
 * possible silently, except where the audit found an unsafe default:
 *
 *  ID_CHECK_REQUIRED_TO_PUBLISH default: required (the current production rule
 *                               is NOT silently removed). A bypass is available
 *                               only in isolated development or tests.
 *  REVIEWS_ENABLED              default: off. The older reviews, which publish at
 *                               once. Home-sharing experiences replace them and
 *                               are always on.
 *  SHOW_GROUP_MEMBER_HINT       default: on. The sign-in page tells people in our
 *                               Telegram group that they can sign in to apply.
 *                               Only "false" hides it.
 */
const flag = (name: string) => (process.env[name] ?? "").trim().toLowerCase();

export function idCheckRequiredToPublish(): boolean {
  if (flag("ID_CHECK_REQUIRED_TO_PUBLISH") !== "false") return true;
  if (process.env.VERCEL_ENV || ["production", "preview", "staging"].includes(flag("APP_ENV"))) return true;
  if (process.env.NODE_ENV === "test") return false;
  if (process.env.NODE_ENV !== "development") return true;

  const loopback = (url: string | undefined) => {
    try {
      return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url ?? "").hostname);
    } catch {
      return false;
    }
  };
  return !(loopback(process.env.BETTER_AUTH_URL) && loopback(process.env.DATABASE_URL));
}

export function reviewsEnabled(): boolean {
  return flag("REVIEWS_ENABLED") === "true";
}

export function showGroupMemberHint(): boolean {
  return flag("SHOW_GROUP_MEMBER_HINT") !== "false";
}
