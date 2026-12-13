import type { Metadata } from "next";

export const productionUrl = new URL("https://simbacasa.com");

const title = "SimbaCasa";
const description = "Home sharing within a curated community.";
const image = {
  url: new URL("/brand/simbacasa-social-v1.png", productionUrl),
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "Golden SimbaCasa wordmark above Feeling Home, Wherever You Are! on a warm cream background.",
};

// Use the same public brand card even when the page itself requires membership.
export const socialMetadata = {
  metadataBase: productionUrl,
  title,
  description,
  openGraph: { type: "website", siteName: title, title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
} satisfies Metadata;
