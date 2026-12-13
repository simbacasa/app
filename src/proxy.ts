import { NextResponse, type NextRequest } from "next/server";
import { adminLane, isDedicatedHqHost } from "@/lib/hq-routing";

export function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  if (!isDedicatedHqHost(host)) return NextResponse.next();

  const lane = adminLane(host);
  if (lane?.kind !== "oidc") return new Response(null, { status: 404 });
  const path = request.nextUrl.pathname;
  if (path === "/") return NextResponse.redirect(new URL("/admin", lane.origin));
  if (path === "/admin" || path.startsWith("/admin/") || path === "/api/admin"
      || path.startsWith("/api/admin/") || path === "/api/membership/withdrawal-review") {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  if ((request.method === "GET" || request.method === "HEAD")
      && /^\/(?:listing\/[0-9]+|members\/[^/]+)\/?$/.test(path)
      && process.env.BETTER_AUTH_URL) {
    const target = new URL(process.env.BETTER_AUTH_URL);
    target.pathname = path;
    return NextResponse.redirect(target);
  }
  return new Response(null, { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image|brand/|icons/|vendor/|favicon[.]ico$|icon[.]png$|brand-mark[.]png$).*)"],
};
