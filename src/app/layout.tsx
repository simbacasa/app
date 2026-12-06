import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, Inter, VT323 } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { LionMark } from "@/components/brand/lion-mark";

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
  description: "Share and find homes within a verified community. Real people, fair prices and a little more trust.",
  appleWebApp: { title: "SimbaCasa" },
  // Stop iPhones turning dates, addresses and numbers into links: they'd be
  // wrong here ("8 Nov – 12 Nov" isn't an event to add to a calendar).
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

/** The browser's top bar on phones, in the header's petrol. */
export const viewport: Viewport = {
  themeColor: "#014E4C",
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
      <body className="min-h-screen flex flex-col" suppressHydrationWarning>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-8 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <LionMark size={28} className="text-petrol" />
          <p className="display mt-4 text-[1.625rem] leading-tight tracking-tight text-ink">
            Feeling home, <em>wherever you go.</em>
          </p>
          <p className="mt-2 text-sm text-ink-muted max-w-md">
            A free noticeboard for our community, grown out of a Telegram group.
            Not a booking service: you arrange everything member to member.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
          <Link href="/about" className="link hover:text-ink">About</Link>
          <Link href="/privacy" className="link hover:text-ink">Privacy</Link>
          <Link href="/terms" className="link hover:text-ink">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
