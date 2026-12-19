"use client";

import { launchEvents, type LaunchEvent } from "@/lib/launch-analytics";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyticsClientKey, analyticsConsentKey, eligiblePage, productionAnalyticsId } from "@/lib/site-analytics";
import { LegalLanguageSelector, legalLanguageEvent, readLegalLanguage } from "./legal-language-selector";
import type { LegalLanguage } from "@/lib/legal-language";
import { WindowTitleBar } from "./v6/window-title-bar";

type Choice = "allow" | "essential";
type SettingsRequest = { trigger: HTMLElement; locale: LegalLanguage };

function analyticsPreview(path: string | null, reviewPreview: string | null | undefined) {
  return process.env.NODE_ENV === "development" &&
    (path === "/brand-lab/analytics-review" || ((path === "/" || path === "/legal") && reviewPreview === "1"));
}

export function CookieSettings({ de, className = "v6-link min-h-11 text-sm" }: { de: boolean; className?: string }) {
  const path = usePathname();
  const search = useSearchParams();
  const [configured, setConfigured] = useState(false);
  useEffect(() => setConfigured(Boolean(productionAnalyticsId(location.hostname))), []);
  if (!configured && !analyticsPreview(path, search?.get("cookiePreview"))) return null;
  return <button type="button" className={className} onClick={(event) => {
    window.dispatchEvent(new CustomEvent<SettingsRequest>("simbacasa:cookie-settings", {
      detail: { trigger: event.currentTarget, locale: de ? "de" : "en" },
    }));
  }}>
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
  const [language, setLanguage] = useState<LegalLanguage>("en");
  const de = language === "de";
  const preview = analyticsPreview(path, search?.get("cookiePreview"));
  const [configured, setConfigured] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);
  const prompt = useRef<HTMLElement>(null);
  const settingsTrigger = useRef<HTMLElement | null>(null);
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
    const syncLanguage = () => setLanguage(readLegalLanguage());
    syncLanguage();
    window.addEventListener(legalLanguageEvent, syncLanguage);
    function loadChoice() {
      let value;
      try { value = localStorage.getItem(analyticsConsentKey); } catch { /* Storage is optional. */ }
      if (value !== "allow") stop();
      permitted.current = value === "allow";
      setChoice(value === "allow" || value === "essential" ? value : null);
    }
    loadChoice();
    function settings(event: Event) {
      const { locale, trigger } = (event as CustomEvent<SettingsRequest>).detail;
      setLanguage(locale);
      settingsTrigger.current = trigger instanceof HTMLElement ? trigger : null;
      if (prompt.current) prompt.current.focus({ preventScroll: true });
      setOpen(true);
    }
    function storage(event: StorageEvent) { if (event.key === analyticsConsentKey || !event.key) loadChoice(); }
    window.addEventListener("simbacasa:cookie-settings", settings);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("simbacasa:cookie-settings", settings);
      window.removeEventListener(legalLanguageEvent, syncLanguage);
      window.removeEventListener("storage", storage);
    };
  }, []);

  useEffect(() => {
    if (open) prompt.current?.focus({ preventScroll: true });
  }, [open]);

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
    settingsTrigger.current?.focus({ preventScroll: true });
    settingsTrigger.current = null;
  }

  if ((!configured && !preview) || /^\/admin(?:\/|$)/.test(path)) return null;
  return <>
    {canMeasure && <iframe ref={frame} title="Analytics" hidden sandbox="allow-scripts" referrerPolicy="no-referrer"
      src={preview ? "/brand-lab/analytics-review/frame" : "/analytics-frame"}
      onLoad={() => frame.current?.contentWindow?.postMessage("simbacasa:analytics-ping", "*")} /> }
    {(open || choice === null) && <section ref={prompt} tabIndex={-1} aria-labelledby="cookie-consent-heading" lang={de ? "de" : "en"}
      className="cookie-consent special-window fixed z-50 border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]">
      <WindowTitleBar label={de ? "Ein kleiner Keks." : "A little cookie."} className="cookie-consent-title"
        action={<LegalLanguageSelector locale={language} onChange={setLanguage} titleBar />} icon={<span className="cookie-consent-pixel" aria-hidden="true" />} />
      <div className="cookie-consent-body grid gap-1 px-3 pt-2 pb-1">
        <h2 id="cookie-consent-heading" className="display text-[1.375rem] leading-6 text-petrol">
          {de ? "Hilf uns zu wachsen." : "Help us grow."}
        </h2>
        <p className="cookie-consent-description text-sm leading-[17px] text-ink-muted">{de
          ? "Wenn du zustimmst, hilft uns Google Analytics, deine Nutzung zu verstehen und SimbaCasa zu verbessern."
          : "With your permission, we use Google Analytics to understand how you use SimbaCasa and make it better."}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-secondary cookie-consent-choice min-w-0 px-1 text-center" onClick={() => choose("essential")}>{de ? "Nur notwendige" : "Essential only"}</button>
          <button type="button" className="btn btn-secondary cookie-consent-choice min-w-0 px-1 text-center" onClick={() => choose("allow")}>{de ? "Analyse erlauben" : "Allow analytics"}</button>
        </div>
        <Link href={de ? "/legal?lang=de#analytics" : "/legal#analytics"} className="cookie-consent-privacy v6-link flex min-h-6 w-fit items-center text-sm">{de ? "Datenschutzerklärung" : "Privacy Notice"}</Link>
      </div>
    </section>}
  </>;
}
