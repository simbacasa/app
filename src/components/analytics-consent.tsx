"use client";

import { launchEvents, type LaunchEvent } from "@/lib/launch-analytics";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyticsClientKey, analyticsConsentKey, eligiblePage, productionAnalyticsId } from "@/lib/site-analytics";
import { WindowTitleBar } from "./v6/window-title-bar";

type Choice = "allow" | "essential";

export function CookieSettings({ de }: { de: boolean }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => setEnabled(Boolean(productionAnalyticsId(location.hostname)) || location.pathname === "/brand-lab/analytics-review"), []);
  if (!enabled) return null;
  return <button type="button" className="v6-link min-h-11 text-sm" onClick={() => window.dispatchEvent(new Event("simbacasa:cookie-settings"))}>
    {de ? "Cookie-Einstellungen" : "Cookie settings"}
  </button>;
}

function removeAnalyticsCookies() {
  const names = document.cookie.split(";").map(cookie => cookie.split("=")[0].trim()).filter(name => /^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(name));
  const domains = ["", "; Domain=simbacasa.com"];
  for (const name of names) {
    for (const domain of domains) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
  }
}

export function AnalyticsConsent() {
  const path = usePathname() ?? "";
  const search = useSearchParams();
  const de = search?.get("lang") === "de";
  const preview = process.env.NODE_ENV === "development" && path === "/brand-lab/analytics-review";
  const [configured, setConfigured] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const last = useRef("");
  const ready = useRef(false);
  const client = useRef("");
  const permitted = useRef(false);
  const pendingEvents = useRef<LaunchEvent[]>([]);
  const page = eligiblePage(preview ? search?.get("path") ?? "/" : path, search ?? new URLSearchParams());

  function stop() {
    permitted.current = false;
    pendingEvents.current = [];
    ready.current = false;
    last.current = "";
    if (frame.current) frame.current.src = "about:blank";
    client.current = "";
    try { localStorage.removeItem(analyticsClientKey); } catch { /* Storage is optional. */ }
    removeAnalyticsCookies();
  }

  useEffect(() => {
    setConfigured(Boolean(productionAnalyticsId(location.hostname)));
    function loadChoice() {
      let value;
      try { value = localStorage.getItem(analyticsConsentKey); } catch { /* Storage is optional. */ }
      if (value !== "allow") stop();
      permitted.current = value === "allow";
      setChoice(value === "allow" || value === "essential" ? value : null);
    }
    loadChoice();
    const settings = () => setOpen(true);
    function storage(event: StorageEvent) { if (event.key === analyticsConsentKey || !event.key) loadChoice(); }
    window.addEventListener("simbacasa:cookie-settings", settings);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("simbacasa:cookie-settings", settings);
      window.removeEventListener("storage", storage);
    };
  }, []);

  const canMeasure = (configured || preview) && choice === "allow" && !/^\/admin(?:\/|$)/.test(path);
  useEffect(() => {
    if (!canMeasure) { ready.current = false; last.current = ""; pendingEvents.current = []; return; }
    if (!page) last.current = "";
    function send() {
      if (!ready.current || !permitted.current) return;
      if (!client.current) {
        const id = crypto.randomUUID();
        try {
          client.current = localStorage.getItem(analyticsClientKey) || id;
          localStorage.setItem(analyticsClientKey, client.current);
        } catch { client.current = id; }
      }
      if (page && last.current !== path + page.path) {
        frame.current?.contentWindow?.postMessage({ type: "simbacasa:page-view", ...page, client: client.current }, "*");
        last.current = path + page.path;
      }
      for (const name of pendingEvents.current.splice(0)) {
        frame.current?.contentWindow?.postMessage({ type: "simbacasa:launch-event", name, client: client.current }, "*");
      }
    }
    function receive(event: MessageEvent) {
      if (event.origin === "null" && event.source === frame.current?.contentWindow && event.data === "simbacasa:analytics-ready") {
        ready.current = true;
        send();
      }
    }
    function launch(event: Event) {
      const name = (event as CustomEvent<LaunchEvent>).detail;
      if (!permitted.current || !launchEvents.includes(name)) return;
      pendingEvents.current.push(name);
      send();
    }
    window.addEventListener("message", receive);
    window.addEventListener("simbacasa:launch-event", launch);
    send();
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("simbacasa:launch-event", launch);
    };
  }, [canMeasure, path, page?.path]); // Only an eligible page creates a page view.

  function choose(value: Choice) {
    if (value !== "allow") stop();
    else permitted.current = true;
    try { localStorage.setItem(analyticsConsentKey, value); } catch { /* Keep the choice for this document. */ }
    setChoice(value);
    setOpen(false);
  }

  if ((!configured && !preview) || /^\/admin(?:\/|$)/.test(path)) return null;
  return <>
    {canMeasure && <iframe ref={frame} title="Analytics" hidden sandbox="allow-scripts" referrerPolicy="no-referrer"
      src={preview ? "/brand-lab/analytics-review/frame" : "/analytics-frame"}
      onLoad={() => frame.current?.contentWindow?.postMessage("simbacasa:analytics-ping", "*")} /> }
    {(open || choice === null) && <section aria-labelledby="cookie-consent-heading" lang={de ? "de" : "en"}
      className="cookie-consent special-window fixed inset-x-3 z-50 mx-auto max-w-md border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]">
      <WindowTitleBar label="SimbaCasa" />
      <div className="space-y-3 px-4 py-3">
        <h2 id="cookie-consent-heading" className="v6-h2 text-petrol">{de ? "Ein Wort zu Cookies" : "A little about cookies"}</h2>
        <p className="text-sm text-ink-muted">{de
          ? "Wir verwenden notwendige Cookies, damit SimbaCasa funktioniert. Mit deiner Erlaubnis nutzen wir auch Google Analytics, um zu verstehen, wie du SimbaCasa nutzt und was wir verbessern können."
          : "We use essential cookies to make SimbaCasa work. With your permission, we also use Google Analytics to understand how you use SimbaCasa and how we can make it better."}</p>
        <div className="grid gap-2 min-[320px]:grid-cols-2">
          <button type="button" className="btn btn-secondary" onClick={() => choose("essential")}>{de ? "Nur notwendige" : "Essential only"}</button>
          <button type="button" className="btn btn-secondary" onClick={() => choose("allow")}>{de ? "Analyse erlauben" : "Allow analytics"}</button>
        </div>
        <Link href={de ? "/privacy#de-analytics" : "/privacy#analytics"} className="v6-link inline-flex min-h-11 items-center text-sm">{de ? "Datenschutzerklärung" : "Privacy Notice"}</Link>
      </div>
    </section>}
  </>;
}
