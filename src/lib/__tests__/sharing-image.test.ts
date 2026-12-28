import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { personalArtworkOptions, sharingIllustration } from "../sharing-artwork";
import { renderSharingImage } from "../sharing-image";
import { sharingFormats, type SharingFormat } from "../sharing-paths";
import type { SharedPost } from "../shared-posts";

const post: SharedPost = {
  city: "Bali", country: "ID", version: 1, title: "Looking for a home in the countryside around Sidemen",
  place: "Bali", type: "Entire home", dates: "From 1 May 2027 · Open-ended · Minimum 3 months",
  price: "Up to IDR 16,000,000 / month", people: "1 person", swap: true,
  qualification: null, duration: null, cover: null,
};

describe("branded sharing images", () => {
  it.each(Object.keys(sharingFormats) as SharingFormat[])("renders the %s format at its published dimensions", async format => {
    const source = await readFile("public/brand/noticeglobe/illustrations/home-15.webp");
    const rendered = await renderSharingImage({ kind: "search", format, sky: "day", post, source, treatment: "illustration" });
    expect(rendered.headers.get("content-type")).toBe(format === "landscape" ? "image/jpeg" : "image/png");
    expect(rendered.headers.get("cache-control")).toContain("no-store");
    const bytes = Buffer.from(await rendered.arrayBuffer());
    expect(await sharp(bytes).metadata()).toMatchObject(sharingFormats[format]);
    // WhatsApp asks for link preview pictures under 600 KB.
    if (format === "landscape") expect(bytes.length).toBeLessThan(300_000);
  });

  it("shows an upright photo from edge to edge, with nothing in front of it", async () => {
    const source = await sharp({ create: { width: 600, height: 900, channels: 3, background: "#ff0000" } }).jpeg().toBuffer();
    const rendered = await renderSharingImage({ kind: "offer", format: "landscape", sky: "sunset", post, source, treatment: "cover" });
    const picture = sharp(Buffer.from(await rendered.arrayBuffer()));
    for (const [left, top] of [[46, 55], [410, 55], [780, 55], [46, 560], [780, 560]]) {
      const [red, green] = await picture.clone().extract({ left, top, width: 1, height: 1 }).raw().toBuffer();
      expect(red).toBeGreaterThan(230);
      expect(green).toBeLessThan(30);
    }
  });

  it("uses the approved destination illustration and recognises only supported profile artwork", () => {
    expect(sharingIllustration(post)).toContain("home-15.webp");
    expect(sharingIllustration({ city: "Sidemen", country: "ID" })).toContain("home-15.webp");
    expect(sharingIllustration({ city: "Utrecht", country: "NL" })).toContain("home-1.webp");
    expect(personalArtworkOptions("/avatars/lions/round-glasses.png")).toEqual(["lion"]);
    expect(personalArtworkOptions("https://unrelated.example/avatars/a148a251-cd99-4728-aba0-a5eb67bb47e6.jpg")).toEqual([]);
  });
});
