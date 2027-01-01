import { describe, expect, it, vi } from "vitest";
import type { Map as MapLibreMap } from "maplibre-gl";
import { cityLimit, zoomOutToGlobe } from "./crossing";

/** Just enough of a map: its zoom, its minus and its events. */
function setUp(zoom: number) {
  const button = Object.assign(new EventTarget(), { disabled: true, title: "", setAttribute: vi.fn() });
  const box = Object.assign(new EventTarget(), { querySelector: () => button });
  const on: Record<string, () => void> = {};
  const map = { zoom, getZoom: () => map.zoom, getMinZoom: () => cityLimit, getContainer: () => box, getCanvas: () => box,
    on: (name: string, listener: () => void) => { on[name] = listener; }, off: vi.fn() };
  const go = vi.fn();
  zoomOutToGlobe(map as unknown as MapLibreMap, { out: "Zoom out", globe: "To the globe" }, go);
  const send = (type: string, values: object) => box.dispatchEvent(Object.defineProperties(new Event(type), Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))));
  return { map, button, go, send, zoomTo: (next: number) => { map.zoom = next; on.zoom(); } };
}
const fingers = (distance: number) => ({ touches: [{ clientX: 0, clientY: 0 }, { clientX: distance, clientY: 0 }] });

describe("zooming out to the globe", () => {
  it("keeps the minus on at the limit and says where it leads", () => {
    const { button, go, zoomTo } = setUp(11.5);
    expect(button).toMatchObject({ disabled: false, title: "Zoom out" });
    button.dispatchEvent(new Event("click"));
    expect(go).not.toHaveBeenCalled();
    button.disabled = true;
    zoomTo(cityLimit);
    expect(button).toMatchObject({ disabled: false, title: "To the globe" });
    button.dispatchEvent(new Event("click"));
    expect(go).toHaveBeenCalledOnce();
  });

  it("needs a second turn of the wheel after the map stops", () => {
    const { map, go, send } = setUp(9.5);
    send("wheel", { timeStamp: 1000, deltaY: 120 });
    map.zoom = cityLimit;
    for (let at = 1100; at < 2000; at += 100) send("wheel", { timeStamp: at, deltaY: 120 });
    expect(go).not.toHaveBeenCalled();
    send("wheel", { timeStamp: 3000, deltaY: 120 });
    expect(go).not.toHaveBeenCalled();
    send("wheel", { timeStamp: 3100, deltaY: 120 });
    expect(go).toHaveBeenCalledOnce();
  });

  it("needs a second pinch after the map stops", () => {
    const { map, go, send } = setUp(9.5);
    send("touchstart", fingers(200));
    map.zoom = cityLimit;
    send("touchmove", fingers(60));
    expect(go).not.toHaveBeenCalled();
    send("touchstart", fingers(200));
    send("touchmove", fingers(180));
    expect(go).not.toHaveBeenCalled();
    send("touchmove", fingers(120));
    expect(go).toHaveBeenCalledOnce();
  });
});
