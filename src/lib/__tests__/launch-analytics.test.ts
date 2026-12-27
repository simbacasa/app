import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyticsFrame } from "../analytics-frame";
import {
  forgetIdentityStarted, noteIdentityStarted, trackApplicationSubmitted, trackHostedIdentityFinished, trackLaunchEvent, waitingEvents,
} from "../launch-analytics";
import { analyticsConsentKey } from "../site-analytics";

const store = () => {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key), size: () => values.size };
};
let tab: ReturnType<typeof store>;
let browser: ReturnType<typeof store>;

beforeEach(() => {
  tab = store();
  browser = store();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", browser);
  vi.stubGlobal("sessionStorage", tab);
  waitingEvents.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("launch events", () => {
  it.each([null, "essential"])("keeps and stores nothing while the choice is %s", choice => {
    if (choice) browser.setItem(analyticsConsentKey, choice);
    trackLaunchEvent("listing_published");
    noteIdentityStarted();
    trackHostedIdentityFinished();
    expect(waitingEvents).toEqual([]);
    expect(tab.size()).toBe(0);
  });

  it("counts a Didit or Stripe application once, however often the result is opened", () => {
    browser.setItem(analyticsConsentKey, "allow");
    noteIdentityStarted();
    trackHostedIdentityFinished();
    trackHostedIdentityFinished();
    expect(waitingEvents).toEqual(["application_submitted"]);
  });

  it("doesn't count it again when the person switches to our team's check", () => {
    browser.setItem(analyticsConsentKey, "allow");
    noteIdentityStarted();
    trackApplicationSubmitted();
    trackHostedIdentityFinished();
    expect(waitingEvents).toEqual(["application_submitted"]);
  });

  it("forgets a started check when consent is withdrawn", () => {
    browser.setItem(analyticsConsentKey, "allow");
    noteIdentityStarted();
    forgetIdentityStarted();
    trackHostedIdentityFinished();
    expect(waitingEvents).toEqual([]);
  });
});

describe("the frame that loads Google", () => {
  it("loads nothing before a message and gives GA4 its settings before starting it", async () => {
    const script = (await analyticsFrame("G-TEST")!.text()).match(/<script>([\s\S]*)<\/script>/)![1];
    let receive: (event: unknown) => void = () => {};
    const added: unknown[] = [];
    const parent = { postMessage: () => {} };
    const frame: Record<string, unknown> = { parent, addEventListener: (_: string, listener: typeof receive) => { receive = listener; },
      document: { createElement: () => ({}), head: { appendChild: (node: unknown) => added.push(node) } } };
    frame.window = frame;
    runInNewContext(script, frame);
    expect(added).toHaveLength(0);
    const send = (data: object, origin = "https://simbacasa.com") => receive({ source: parent, origin, data });
    const view = { type: "simbacasa:page-view", path: "/about", title: "About", client: "11111111-2222" };
    send(view, "https://example.com");
    send({ ...view, path: "/profile" });
    expect(added).toHaveLength(0);
    send(view);
    expect(added).toHaveLength(1);
    const calls = (frame.dataLayer as ArrayLike<unknown>[]).map(call => Array.from(call));
    expect(calls.map(([name]) => name)).toEqual(["consent", "set", "js", "config", "event"]);
    expect(calls[1][1]).toMatchObject({ send_page_view: false, client_id: "11111111-2222",
      page_location: "https://simbacasa.com/about", page_title: "About", page_referrer: "", allow_google_signals: false });
  });
});
