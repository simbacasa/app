import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, Inter, VT323 } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { LionMark } from "@/components/brand/lion-mark";
import { RayLines } from "@/components/brand/sun-rays";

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
    <footer className="v3-petrol relative mt-24 overflow-hidden">
      {/* Quiet rays: the atmospheric register, felt more than seen. */}
      <RayLines className="pointer-events-none absolute -right-[18%] -top-[60%] w-[70%] min-w-[560px] text-background/[0.07]" lines={100} inner={0.1} />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pt-14 pb-10 sm:px-6 md:grid-cols-[1.2fr_1fr] md:items-end">
        <div>
          <span className="flex items-center gap-3">
            <LionMark size={40} className="text-gold" />
            <span className="v3-wordmark text-[1.75rem] text-background">SimbaCasa</span>
          </span>
          <p className="display mt-6 text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] leading-[1.05] italic text-background">
            Feeling home, wherever you go.
          </p>
          <p className="mt-3 max-w-md text-sm text-background/75">
            A noticeboard for our community, grown out of a Berlin Telegram
            group. Not a booking service: you arrange everything member to member.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-2 text-[0.9375rem] sm:grid-cols-3 md:justify-self-end">
          {[["/#find", "Find a home"], ["/new", "Share a home"], ["/about", "About"], ["/first-pride", "The First Pride"],
            ["/membership", "Membership"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
            <Link key={href} href={href} className="py-1 text-background/85 hover:text-background hover:underline">{label}</Link>
          ))}
        </nav>
      </div>
      <div className="relative border-t border-background/15">
        <p className="retro mx-auto max-w-7xl px-4 py-4 text-[1rem] text-gold/90 sm:px-6">SIMBACASA · BERLIN · VERIFIED PEOPLE · FAIR-PRICE PLEDGE · SHARED HOMES</p>
      </div>
    </footer>
  );
}
