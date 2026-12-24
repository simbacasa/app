import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PhotoUploader } from "@/components/photo-uploader";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

const callbacks = { onChange: () => {}, onFramingChange: () => {}, onBusyChange: () => {} };

it("offers desktop and touch upload actions using the same multiple-file picker", () => {
  const html = renderToStaticMarkup(<PhotoUploader {...callbacks} keys={[]} showPublishingRequirement />);
  expect(html).toContain("Drag your photographs here");
  expect(html).toContain("+ Choose photographs");
  expect(html).toContain("Add photographs");
  expect(html).toContain("Take a photograph");
  expect(html.match(/multiple=""/g)).toHaveLength(1);
  expect(html).toContain('capture="environment"');
  expect(html).toContain("Add at least one photograph of your home before publishing.");
});

it("keeps cover, reorder and replacement controls when adding is disabled at the limit", () => {
  const keys = Array.from({ length: 12 }, (_, index) => `photo-${index}.jpg`);
  const html = renderToStaticMarkup(<PhotoUploader {...callbacks} keys={keys} keepPhoto />);
  expect(html).toMatch(/<button[^>]*disabled[^>]*>\+ Choose photographs<\/button>/);
  expect(html).toContain("Cover photo");
  expect(html).toContain('aria-label="Move photo 2 earlier"');
  expect(html).toContain('aria-label="Replace photo 12"');
});

it("pins the cover in the rendered gallery and disables moving the second photo into its slot", () => {
  const html = renderToStaticMarkup(<PhotoUploader {...callbacks} keys={["cover", "second", "third"]} />);
  expect(html).toMatch(/data-photo-index="0"[^>]*draggable="false"/);
  expect(html).toMatch(/disabled=""[^>]*aria-label="Move photo 2 earlier"/);
  expect(html.match(/Adjust framing/g)).toHaveLength(1);
});
