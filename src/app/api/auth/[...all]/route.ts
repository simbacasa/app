import { getAuth, getSessionAuth } from "@/lib/auth";

/** better-auth mounts all of its endpoints under /api/auth/*. */
async function handler(request: Request): Promise<Response> {
  // Signing out doesn't involve Telegram, so it works when Telegram doesn't answer.
  const signingOut = new URL(request.url).pathname.endsWith("/sign-out");
  return (signingOut ? getSessionAuth() : getAuth()).handler(request);
}

export { handler as GET, handler as POST };
