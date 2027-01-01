import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";
import { lanAddresses } from "./src/lib/lan";

const nextConfig: NextConfig = {
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|TelegramBot`, "i"),
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    // Pictures that go inside our emails.
    "/**": ["./public/brand/email/*.png"],
    "/api/sharing/**": ["./src/lib/membership-pdf-assets/*.ttf", "./public/brand/simbacasa-golden-brush.webp", "./public/brand/publishing/lion-sprites.png", "./public/icons/noticeboard-pushpin.png", "./public/brand/noticeglobe/illustrations/home-*.webp", "./public/avatars/lions/*.png"],
    "/api/**/membership/invoices/**": ["./src/lib/membership-pdf-assets/*.ttf", "./src/lib/membership-pdf-assets/wordmark.png", "./public/brand-mark.png"],
    "/api/safe-home-sharing/**": ["./src/lib/membership-pdf-assets/*.ttf", "./src/lib/membership-pdf-assets/wordmark.png", "./public/brand-mark.png", "./public/safe-home-sharing/host.png", "./public/safe-home-sharing/guest.png"],
    "/api/**/guide": ["./src/lib/membership-pdf-assets/*.ttf", "./src/lib/membership-pdf-assets/wordmark.png", "./public/brand-mark.png", "./public/icons/listing-information/*.png"],
    "/api/membership/contract": ["./src/lib/membership-pdf-assets/*.ttf", "./src/lib/membership-pdf-assets/wordmark.png", "./public/brand-mark.png"],
  },
  // Keep the development badge from covering the first mobile taskbar link.
  devIndicators: false,
  // Lets a phone on the same Wi-Fi open the dev server at this computer's
  // address (e.g. http://192.168.178.114:4000). Dev only.
  // Also a tunnel's address (BETTER_AUTH_URL), for testing Telegram locally.
  allowedDevOrigins: [
    ...lanAddresses(),
    ...(process.env.BETTER_AUTH_URL?.startsWith("https://") ? [new URL(process.env.BETTER_AUTH_URL).hostname] : []),
  ],
  images: {
    // Photos are served from R2 through Cloudflare Image Transformations,
    // not Next's optimiser.
    unoptimized: true,
  },
  // The old address of My Posts, still in emails and Telegram messages already sent.
  async redirects() {
    return [{ source: "/my-listings", destination: "/my-posts", permanent: true }];
  },
  // Keep every environment (production included) out of search results.
  // Link previews still work: they don't read this header.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

// Error reports (src/instrumentation.ts). With SENTRY_AUTH_TOKEN, a build also gives Sentry the
// source maps that turn a browser error into a readable line of our code. Members never get them.
const uploadsSourceMaps = Boolean(process.env.SENTRY_AUTH_TOKEN);
export default withSentryConfig(nextConfig, {
  org: "simbacasa",
  project: "simbacasa-app",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !uploadsSourceMaps, delete: true },
  release: { create: uploadsSourceMaps },
  // A problem at Sentry must not stop us from publishing the site.
  errorHandler: (error) => console.warn("Sentry source maps:", error.message),
});
