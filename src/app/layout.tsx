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
import { Inter, VT323 } from "next/font/google";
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
 *
 * Podkova is drawn smaller than most typefaces. size-adjust brings its small
 * letters up to the usual height. The second file holds letters such as ł or ş
 * and only loads when a page has them.
 */
const podkova = localFont({
  src: "../components/v6/fonts/podkova-latin.woff2",
  weight: "400 800",
  variable: "--font-podkova",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  declarations: [
    { prop: "size-adjust", value: "112%" },
    { prop: "unicode-range", value: "U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+1FA-1FB, U+22A-22D, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+327, U+1E08-1E09, U+1E2E-1E2F, U+1E4C-1E4F, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215" },
  ],
});
const podkovaExtended = localFont({
  src: "../components/v6/fonts/podkova-latin-ext.woff2",
  weight: "400 800",
  variable: "--font-podkova-extended",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "size-adjust", value: "112%" },
    { prop: "unicode-range", value: "U+100-130, U+134-148, U+14A-151, U+154-17E, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1E6-1E7, U+1EA-1EB, U+1FA-21B, U+22A-22D, U+230-233, U+237, U+259, U+2B9-2BA, U+2BC, U+2BE-2BF, U+2C7-2CC, U+2DD, U+300-301, U+303-304, U+306-309, U+30B-30C, U+30F, U+311, U+31B, U+323, U+326, U+328, U+32E, U+331, U+1E08-1E09, U+1E0C-1E0F, U+1E14-1E17, U+1E1C-1E1D, U+1E20-1E21, U+1E24-1E25, U+1E2A-1E2B, U+1E2E-1E2F, U+1E36-1E37, U+1E3A-1E3B, U+1E42-1E49, U+1E4C-1E53, U+1E5A-1E5B, U+1E5E-1E69, U+1E6C-1E6F, U+1E78-1E7B, U+1E80-1E85, U+1E8E-1E8F, U+1E92-1E93, U+1E97, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A3-20A4, U+20A6-20A7, U+20A9, U+20AB, U+20AD-20AE, U+20B1-20B2, U+20B4-20B5, U+20B8-20BA, U+20BC-20BD, U+2113" },
  ],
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
          className={`${podkova.variable} ${podkovaExtended.variable} ${inter.variable} ${vt323.variable} ${signal.variable}`}>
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
