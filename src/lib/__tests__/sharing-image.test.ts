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
    const rendered = await renderSharingImage({ kind: "search", format, post, source, treatment: "illustration" });
    expect(rendered.headers.get("content-type")).toContain("image/png");
    expect(rendered.headers.get("cache-control")).toContain("no-store");
    expect(await sharp(Buffer.from(await rendered.arrayBuffer())).metadata()).toMatchObject(sharingFormats[format]);
  });

  it("uses the approved destination illustration and recognises only supported profile artwork", () => {
    expect(sharingIllustration(post)).toContain("home-15.webp");
    expect(sharingIllustration({ city: "Sidemen", country: "ID" })).toContain("home-15.webp");
    expect(sharingIllustration({ city: "Utrecht", country: "NL" })).toContain("home-1.webp");
    expect(personalArtworkOptions("/avatars/lions/round-glasses.png")).toEqual(["lion"]);
    expect(personalArtworkOptions("https://unrelated.example/avatars/a148a251-cd99-4728-aba0-a5eb67bb47e6.jpg")).toEqual([]);
  });
});
