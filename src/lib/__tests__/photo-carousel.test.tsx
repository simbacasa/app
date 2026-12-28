import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PhotoCarousel } from "@/components/photo-carousel";

it("fills the frame on a post and shows the part of the cover the host chose", () => {
  const html = renderToStaticMarkup(<PhotoCarousel editorial urls={["/cover.jpg", "/second.jpg"]} coverPosition="50% 70%" />);
  expect(html).not.toContain("object-contain");
  expect(html.match(/object-cover/g)).toHaveLength(2);
  expect(html.match(/object-position:50% 70%/g)).toHaveLength(1);
});

it("shows whole photos in the full-screen gallery", () => {
  const html = renderToStaticMarkup(<PhotoCarousel variant="fullscreen" urls={["/cover.jpg"]} coverPosition="50% 70%" />);
  expect(html).toContain("object-contain");
  expect(html).not.toContain("object-position");
});
