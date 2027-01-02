import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PhotoCarousel } from "@/components/photo-carousel";
import { PhotoTurns, type PhotoTurn } from "@/components/listing-photograph";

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

it("loads the card on show first and nothing yet for a card further back", () => {
  const card = (turn: PhotoTurn) => renderToStaticMarkup(
    <PhotoTurns value={turn}><PhotoCarousel variant="card" urls={["/cover.jpg", "/second.jpg"]} /></PhotoTurns>);
  expect(card("now").match(/fetchPriority="(high|low)"/gi)).toEqual(['fetchPriority="high"', 'fetchPriority="low"']);
  expect(card("next")).not.toMatch(/fetchPriority="high"/i);
  expect(card("next")).toContain('src="/cover.jpg"');
  expect(card("wait")).not.toContain("src=");
});

it("loads the next photo of an open gallery before the swipe, and a card's only once someone is there", () => {
  const urls = ["/1.jpg", "/2.jpg", "/3.jpg"];
  const loading = (html: string) => [...html.matchAll(/loading="(\w+)"/g)].map(([, value]) => value);
  expect(loading(renderToStaticMarkup(<PhotoCarousel editorial urls={urls} />))).toEqual(["eager", "eager", "lazy"]);
  expect(loading(renderToStaticMarkup(<PhotoCarousel variant="card" urls={urls} />))).toEqual(["lazy", "lazy", "lazy"]);
});
