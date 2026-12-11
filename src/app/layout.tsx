import { renewalTestEnabled } from "@/lib/membership-contract";
import { InitialLoading } from "@/components/v6/initial-loading";
import { AppScrollRestoration } from "@/components/v6/app-scroll-restoration";
import { AppViewport } from "@/components/v6/app-viewport";
import { BottomNav } from "@/components/v6/bottom-nav";
import { FormValidationFeedback } from "@/components/v6/form-validation-feedback";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Fraunces, Inter, VT323 } from "next/font/google";
import "./globals.css";
import { PublicSiteChrome } from "@/components/public-site-chrome";
import { SiteHeader, SiteTaskbar } from "@/components/site-header";

/*
 * The three brand typefaces, self-hosted by next/font: no request reaches
 * Google from a visitor's browser.
 */
const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-fraunces",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-inter",
  display: "swap",
});
const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vt323",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SimbaCasa",
  description: "Share and find homes within an approved community. Real people, fair prices and a little more trust.",
  appleWebApp: { title: "SimbaCasa" },
  // Stop iPhones turning dates, addresses and numbers into links: they'd be
  // wrong here ("8 Nov – 12 Nov" isn't an event to add to a calendar).
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

/** The browser's top bar on phones, in the canvas off-white. */
export const viewport: Viewport = {
  themeColor: "#FAF6EF",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Chrome on iPhone adds its own attributes to <html> (and to every form
    // and field, for autofill: hence suppressHydrationWarning on each of them)
    // before React loads; extensions such as ColorZilla do the same
    // to <body>. suppressHydrationWarning only ignores attribute differences
    // on that one element, never on anything inside it.
    <html lang="en" suppressHydrationWarning
          className={`${fraunces.variable} ${inter.variable} ${vt323.variable}`}>
      <body className="app-shell min-h-screen flex flex-col" suppressHydrationWarning>
        <AppViewport />
        <Suspense fallback={null}><AppScrollRestoration /></Suspense>
        <div className="app-page-viewport">
          <div id="app-scroll" className="app-scroll flex flex-col">
            <InitialLoading />
            <PublicSiteChrome><Suspense fallback={null}><SiteHeader /></Suspense></PublicSiteChrome>
            <main className="flex-1">{children}</main>
            <FormValidationFeedback />
            <PublicSiteChrome><SiteFooter /></PublicSiteChrome>
          </div>
        </div>
        <PublicSiteChrome>
          <div className="app-taskbar">
            <Suspense fallback={<div inert><BottomNav signedIn={false} /></div>}><SiteTaskbar /></Suspense>
          </div>
        </PublicSiteChrome>
      </body>
    </html>
  );
}

/**
 * V6: a minimal off-white footer. The tagline, the links people need (legal
 * included), nothing decorative.
 */
function SiteFooter() {
  const links: [string, string][] = [
    // Finding and sharing live in the header and the bottom
    // bar, so the footer keeps what people look for last: who we are and the rules.
    ["/about", "About"], ["/membership", "Membership"],
    ["/privacy", "Privacy"], ["/terms", "Terms"],
  ];
  if (renewalTestEnabled()) {
    links.push(["/membership/cancel", "Cancel your contract"], ["/membership/withdraw", "Withdraw from your contract"]);
  }
  return (
    <footer className="mt-20 border-t border-[#E8E1D6]">
      <div className="mx-auto max-w-6xl px-5 py-7 lg:max-w-[40rem] lg:px-6 lg:pb-10 lg:text-center">
        <p className="display text-[1.0625rem] italic text-petrol">Feeling home, wherever you are.</p>
        <nav aria-label="Footer" className="mt-3 flex flex-wrap gap-x-4 text-[0.8125rem] text-ink-muted lg:justify-center">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-petrol hover:underline">{label}</Link>
          ))}
        </nav>
        <p className="mt-1 text-[0.75rem] text-ink-muted">
          A member-to-member community from Berlin.
        </p>
      </div>
    </footer>
  );
}
