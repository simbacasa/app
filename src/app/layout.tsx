import { mastheadBootstrap } from "@/lib/masthead-atmosphere";
import { MarketplaceVerificationDialog } from "@/components/marketplace-verification-dialog";
import { currentUser } from "@/lib/session";
import { marketplaceApplicationStep, onboardingReady } from "@/lib/onboarding-progress";
import { AnalyticsConsent } from "@/components/analytics-consent";
import { LocalizedSiteFooter } from "@/components/site-footer";
import { PageNavigationLoading } from "@/components/v6/page-navigation-loading";
import { InitialLoading } from "@/components/v6/initial-loading";
import { postCategoryProperties } from "@/lib/post-category-colours";
import type { CSSProperties } from "react";
import { AppScrollRestoration } from "@/components/v6/app-scroll-restoration";
import { AppViewport } from "@/components/v6/app-viewport";
import { FormValidationFeedback } from "@/components/v6/form-validation-feedback";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Fraunces, Inter, VT323 } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "./pastel-preview.css";
import "./member-palette.css";
import { PastelPreview } from "@/components/v6/pastel-preview";
import { PublicSiteChrome } from "@/components/public-site-chrome";
import { SiteHeader, SiteTaskbar } from "@/components/site-header";
import { socialMetadata } from "@/lib/social-metadata";

/*
 * The three brand typefaces, self-hosted by next/font: no request reaches
 * Google from a visitor's browser. "subsets" only says what every page loads
 * up front; letters such as ł or ş still load by themselves when a page has them.
 */
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-fraunces",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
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

// The TV uses inline CSS artwork. Preload its tiny display font with the shared shell.
const signal = localFont({
  src: "../components/v6/fonts/signal.woff",
  variable: "--font-signal",
  display: "swap",
});

export const metadata: Metadata = {
  ...socialMetadata,
  appleWebApp: { title: "SimbaCasa" },
  robots: { index: false, follow: false },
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

async function VerificationPrompt() {
  const viewer = await currentUser().catch(() => null);
  if (!viewer || viewer.isBanned || onboardingReady(viewer)) return null;
  return <MarketplaceVerificationDialog step={marketplaceApplicationStep(viewer)} />;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Chrome on iPhone adds its own attributes to <html> (and to every form
    // and field, for autofill: hence suppressHydrationWarning on each of them)
    // before React loads; extensions such as ColorZilla do the same
    // to <body>. suppressHydrationWarning only ignores attribute differences
    // on that one element, never on anything inside it.
    <html lang="en" suppressHydrationWarning
          className={`${fraunces.variable} ${inter.variable} ${vt323.variable} ${signal.variable}`}>
      <head>
        {/* Set the visitor’s local atmosphere before the first homepage paint. */}
        <script dangerouslySetInnerHTML={{ __html: mastheadBootstrap }} />
      </head>
      <body style={postCategoryProperties as CSSProperties} className="app-shell min-h-screen flex flex-col" suppressHydrationWarning>
        <PageNavigationLoading>
          <PastelPreview>
            <AppViewport />
            <Suspense fallback={null}><VerificationPrompt /></Suspense>
            <Suspense fallback={null}><AnalyticsConsent /></Suspense>
            <Suspense fallback={null}><AppScrollRestoration /></Suspense>
            <div className="app-page-viewport">
              <div id="app-scroll" className="app-scroll flex flex-col">
                <PublicSiteChrome><Suspense fallback={null}><SiteHeader /></Suspense></PublicSiteChrome>
                <main className="flex-1"><InitialLoading>{children}</InitialLoading></main>
                <FormValidationFeedback />
                <PublicSiteChrome>
                  <Suspense fallback={null}>
                    <LocalizedSiteFooter />
                  </Suspense>
                </PublicSiteChrome>
              </div>
            </div>
            <PublicSiteChrome>
              <Suspense fallback={null}><SiteTaskbar /></Suspense>
            </PublicSiteChrome>
          </PastelPreview>
        </PageNavigationLoading>
      </body>
    </html>
  );
}
