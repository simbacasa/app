import { renewalTestEnabled } from "@/lib/membership-contract";
import { InitialLoading } from "@/components/v6/initial-loading";
import { AppScrollRestoration } from "@/components/v6/app-scroll-restoration";
import { AppViewport } from "@/components/v6/app-viewport";
import { FormValidationFeedback } from "@/components/v6/form-validation-feedback";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Fraunces, Inter, VT323 } from "next/font/google";
import "./globals.css";
import "./pastel-preview.css";
import { PastelPreview } from "@/components/v6/pastel-preview";
import { PublicSiteChrome } from "@/components/public-site-chrome";
import { SiteHeader, SiteTaskbar } from "@/components/site-header";
import { socialMetadata } from "@/lib/social-metadata";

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
  ...socialMetadata,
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
        <PastelPreview>
          <AppViewport />
          <Suspense fallback={null}><AppScrollRestoration /></Suspense>
          <div className="app-page-viewport">
            <div id="app-scroll" className="app-scroll flex flex-col">
              <PublicSiteChrome><Suspense fallback={null}><SiteHeader /></Suspense></PublicSiteChrome>
              <main className="flex-1"><InitialLoading>{children}</InitialLoading></main>
              <FormValidationFeedback />
              <PublicSiteChrome><SiteFooter /></PublicSiteChrome>
            </div>
          </div>
          <PublicSiteChrome>
            <Suspense fallback={null}><SiteTaskbar /></Suspense>
          </PublicSiteChrome>
        </PastelPreview>
      </body>
    </html>
  );
}

function SiteFooter() {
  const links: [string, string][] = [
    // Finding and sharing live in the header and the bottom
    // bar, so the footer keeps what people look for last: who we are and the rules.
    ["/about", "About"], ["/membership", "Membership"],
    ["/privacy", "Privacy"], ["/terms", "Terms"],
  ];
  return (
    <footer className="mt-8 sm:mt-10">
      <div className="mx-auto max-w-6xl px-5 py-6 text-center lg:px-6">
        <Link href="/" aria-label="SimbaCasa home" className="inline-flex min-h-11 items-center">
          <Image src="/brand/simbacasa-golden-brush.webp" alt="" width={2172} height={724}
                 sizes="(max-width: 39.99rem) 128px, 144px" className="h-auto w-32 sm:w-36" />
        </Link>
        <nav aria-label="Footer" className="mt-1 flex flex-wrap justify-center gap-x-4 font-retro text-lg text-petrol">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-petrol hover:underline">{label}</Link>
          ))}
        </nav>
        <p className="mt-1 text-sm text-ink-muted">
          Born in Berlin. At home in the world.
        </p>
        {renewalTestEnabled() && <nav aria-label="Membership legal actions" className="flex flex-wrap justify-center gap-x-4 font-sans text-[0.65625rem] font-normal text-ink-muted">
          <Link className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-petrol" href="/membership/cancel">Cancel membership</Link>
          <Link className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-petrol" href="/membership/withdraw">Withdraw from contract</Link>
        </nav>}
      </div>
    </footer>
  );
}
