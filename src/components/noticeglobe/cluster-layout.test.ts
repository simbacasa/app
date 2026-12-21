import { describe, expect, it } from "vitest";
import { clusterDropdown, clusterMenuFit } from "./cluster-layout";

describe("NoticeGlobe regional navigation", () => {
  const bounds = { left: 18, right: 308, top: 86, bottom: 560 };
  it("keeps a dropdown out of the header and taskbar near both viewport edges", () => {
    for (const anchor of [{ x: 20, y: 92 }, { x: 306, y: 554 }]) {
      const menu = clusterDropdown(anchor, bounds, 126, 44, 20);
      expect(menu.left).toBeGreaterThanOrEqual(bounds.left + 6);
      expect(menu.left + menu.width).toBeLessThanOrEqual(bounds.right - 6);
      expect(menu.top).toBeGreaterThanOrEqual(bounds.top + 6);
      expect(menu.top + menu.height).toBeLessThanOrEqual(bounds.bottom - 6);
      expect(anchor.y < 300 ? menu.top > anchor.y : menu.top + menu.height < anchor.y).toBe(true);
    }
  });

  it("fits all short lists and sizes long lists to whole rows at both row sizes", () => {
    for (const row of [40, 44]) {
      expect(clusterMenuFit(220, row, 3)).toEqual({ overflow: false, height: 3 * row + 2 });
      expect(clusterMenuFit(220, row, 20)).toEqual({
        overflow: true, height: Math.floor((220 - 2) / row) * row + 2,
      });
    }
  });

  it("prefers below when the full menu fits even if there is more space above", () => {
    const menu = clusterDropdown({ x: 160, y: 385 }, bounds, 126, 40, 2);
    expect(menu).toMatchObject({ top: 399, height: 82, overflow: false });
  });

  it.each([2, 5, 10, 20])("fits %i long destination names within a narrow viewport", count => {
    for (const y of [114, 530]) {
      const menu = clusterDropdown({ x: 30, y }, bounds, 520, 44, count);
      expect(menu.width).toBe(278);
      expect(menu.overflow).toBe(count >= 10);
      expect((menu.height - 2) % 44).toBe(0);
      expect(y < 300 ? menu.top > y : menu.top + menu.height < y).toBe(true);
    }
  });

  it("limits an unusually wide menu and does not display a partial row", () => {
    const menu = clusterDropdown({ x: 40, y: 115 }, { left: 22, right: 302, top: 86, bottom: 151 }, 420, 44, 1);
    expect(menu).toMatchObject({ left: 28, width: 268, height: 0, overflow: true });
  });
});
