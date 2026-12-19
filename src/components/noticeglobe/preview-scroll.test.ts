import { describe, expect, it } from "vitest";
import { desktopPreviewScrollDelta } from "./preview-scroll";

describe("desktop city window positioning", () => {
  const visible = { top: 0, bottom: 700 };
  const topMargin = 12;

  it("clears the bottom navigation while keeping a fitting panel fully visible", () => {
    expect(desktopPreviewScrollDelta({ top: 150, bottom: 760 }, visible, topMargin)).toBe(60);
    expect(desktopPreviewScrollDelta({ top: 40, bottom: 650 }, visible, topMargin)).toBe(0);
  });

  it("starts a tall window at the top even when the previous city was scrolled further down", () => {
    expect(desktopPreviewScrollDelta({ top: -70, bottom: 670 }, visible, topMargin)).toBe(-82);
  });

  it("keeps top clearance when a window would only fit without that gap", () => {
    expect(desktopPreviewScrollDelta({ top: 90, bottom: 785 }, visible, topMargin)).toBe(78);
  });
});
