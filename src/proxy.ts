import { NextResponse, type NextRequest } from "next/server";
import { adminLane, isDedicatedHqHost } from "@/lib/hq-routing";

import { isContractualPage, legalLanguageCookie } from "@/lib/legal-language";

const legacyLegalSections = new Map([
  ["/impressum", "impressum"], ["/privacy", "privacy"], ["/terms", "terms"],
]);

const isAdminPath = (path: string) => path === "/admin" || path.startsWith("/admin/") || path === "/api/admin"
  || path.startsWith("/api/admin/") || path === "/api/membership/withdrawal-review";

export function proxy(request: NextRequest) {
  const host = request.headers.get("host");
  if (!isDedicatedHqHost(host)) {
    // Administration lives only on HQ (staff sign-in with two-step verification).
    // The member site has no admin pages; only the isolated local HQ test may serve them.
    if (isAdminPath(request.nextUrl.pathname) && adminLane(host)?.kind !== "local") return new Response(null, { status: 404 });
    const path = request.nextUrl.pathname;
    if ((request.method === "GET" || request.method === "HEAD") && !path.startsWith("/api/") && !path.startsWith("/brand-lab/")) {
      const url = request.nextUrl.clone();
      const requested = url.searchParams.get("lang");
      const legacySection = legacyLegalSections.get(path.replace(/\/$/, ""));
      if (legacySection) {
        url.pathname = "/legal";
        url.searchParams.set("section", legacySection);
        if (requested === null && request.cookies.get(legalLanguageCookie)?.value === "de") url.searchParams.set("lang", "de");
        // Leave the Location fragment empty so browsers carry over old deep links.
        return NextResponse.redirect(url);
      }
      const localizedPreview = process.env.NODE_ENV === "development"
        && ((path === "/" && requested === "de") || path === "/hosted-identity-review");
      const consolidatedLegal = path === "/legal" || path === "/legal/";
      const localizedEntry = (path === "/about" || path === "/join") && (requested === "en" || requested === "de");
      if (!localizedPreview && !consolidatedLegal && !localizedEntry && !isContractualPage(path) && requested !== null) {
        url.searchParams.delete("lang");
        return NextResponse.redirect(url);
      }
      if (isContractualPage(path) && requested === null && request.cookies.get(legalLanguageCookie)?.value === "de") {
        url.searchParams.set("lang", "de");
        return NextResponse.redirect(url);
      }
    }
    return NextResponse.next();
  }

  const lane = adminLane(host);
  if (lane?.kind !== "oidc") return new Response(null, { status: 404 });
  const path = request.nextUrl.pathname;
  if (path === "/") return NextResponse.redirect(new URL("/admin", lane.origin));
  if (isAdminPath(path)) {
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
