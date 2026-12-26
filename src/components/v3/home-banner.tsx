"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

import Image from "next/image";
import { preload } from "react-dom";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { Mascot } from "@/components/brand/mascot";
import { paintMastheadWater, MASTHEAD_SUN_X, WATER_WIDTH, WATER_HEIGHT } from "@/lib/banner-water";

import { livingSkyAtHour, livingSkyStops, localLivingSky, type MastheadAtmosphere } from "@/lib/masthead-atmosphere";

const wordmarkAssets = {
  original: "/landing/simbacasa-masthead-pixels.png",
  "cinematic-first": "/landing/simbacasa-masthead-cinematic.png",
  cinematic: "/landing/simbacasa-masthead-cinematic-bold.png",
} as const;

const wordmarkClasses = {
  current: "home-banner-word",
  refined: "home-banner-word scale-110",
  final: "home-banner-word scale-[1.23]",
  composition: "home-banner-word",
} as const;

export function HomeBanner({ previewAtmosphere, quiet = false, href, onNavigate }: {
  previewAtmosphere?: MastheadAtmosphere; quiet?: boolean; href?: string; onNavigate?: ComponentProps<typeof Link>["onNavigate"];
}) {
  const [manual, setManual] = useState<number | null>(null);
  const [showSelector, setShowSelector] = useState(false);
  const [lettering, setLettering] = useState<keyof typeof wordmarkAssets>("original");
  const [homepage, setHomepage] = useState<keyof typeof wordmarkClasses>(previewAtmosphere ? "current" : "composition");
  const finalPreview = homepage === "final" || homepage === "composition";
  const atmosphere = previewAtmosphere ?? "daytime";
  const [cloudColour, setCloudColour] = useState<string>();

  useEffect(() => {
    // Banner experiments are available only in the local design review.
    if (process.env.NODE_ENV !== "development" || previewAtmosphere || quiet) return;
    const params = new URLSearchParams(location.search);
    const requested = params.get("masthead");
    const requestedHomepage = params.get("homepage");
    const refinementPreview = requestedHomepage === "refined" || requestedHomepage === "final" || requestedHomepage === "composition";
    if (refinementPreview) setHomepage(requestedHomepage);
    const requestedLettering = requestedHomepage === "refined" || requestedHomepage === "final" ? "cinematic" : params.get("lettering");
    if (requestedLettering === "cinematic" || requestedLettering === "cinematic-first") {
      setLettering(requestedLettering);
    }
    const aliases: Record<string, number> = { morning: 9, daytime: 13, evening: 18 };
    const stop = livingSkyStops.find(item => item.label.toLowerCase().replace(" ", "-") === requested);
    setShowSelector(requested === "review" || Boolean(stop || (requested && requested in aliases)));
    if (stop) setManual(stop.hour);
    else if (requested && requested in aliases) setManual(aliases[requested]);
  }, [previewAtmosphere, quiet]);

  useEffect(() => {
    if (previewAtmosphere) return;
    const sync = () => {
      const frame = manual === null ? localLivingSky() : livingSkyAtHour(manual);
      const root = document.documentElement.style;
      const [upper, horizon, cloud] = frame.palette;
      root.setProperty("--home-sky-upper", upper);
      root.setProperty("--home-sky-horizon", horizon);
      setCloudColour(cloud);
      root.setProperty("--home-landscape-grade", `brightness(${frame.brightness}) saturate(${frame.saturation}) sepia(${frame.warmth})`);
      root.setProperty("--home-night", String(frame.night));
      root.setProperty("--home-sunset", String(frame.evening * (1 - frame.night)));
      root.setProperty("--home-dawn", String(frame.dawn * (1 - frame.night)));
    };
    sync();
    const timer = window.setInterval(sync, 15_000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
    };
  }, [manual, previewAtmosphere]);

  const banner = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [motion, setMotion] = useState(false);
  const elapsed = useRef(0);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!preference.matches && !document.hidden);
    sync();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (banner.current) observer.observe(banner.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const wordmark = wordmarkAssets[lettering];
  const runningLion = "/brand/mascot/lion-approved.png";
  const [readyWordmark, setReadyWordmark] = useState<string>();
  if (quiet) {
    preload(wordmark, { as: "image", fetchPriority: "high" });
    preload(runningLion, { as: "image", fetchPriority: "high" });
  }
  useEffect(() => {
    if (!quiet) return;
    let active = true;
    const ready = [wordmark, runningLion].map(src => {
      const image = new window.Image();
      image.src = src;
      return image.decode();
    });
    Promise.all(ready).then(() => { if (active) setReadyWordmark(wordmark); }).catch(() => {});
    return () => { active = false; };
  }, [quiet, wordmark, runningLion]);

  const artworkReady = !quiet || readyWordmark === wordmark;
  const running = artworkReady && motion && visible && !paused;
  useEffect(() => {
    const surface = water.current?.getContext("2d");
    if (!surface) return;
    const frame = surface.createImageData(WATER_WIDTH, WATER_HEIGHT);
    let last = performance.now();

    function draw(delta: number) {
      elapsed.current = (elapsed.current + delta / (atmosphere === "daytime" ? 26_000 : 30_000)) % 1;
      paintMastheadWater(frame, elapsed.current, atmosphere, homepage, cloudColour);
      surface?.putImageData(frame, 0, 0);
    }

    draw(0);
    if (!running) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      draw(now - last);
      last = now;
    }, 84);
    return () => window.clearInterval(timer);
  }, [running, atmosphere, homepage, cloudColour]);

  return (
    <div ref={banner} className="home-banner" data-atmosphere={atmosphere} data-local-atmosphere={!previewAtmosphere || undefined} data-running={running} data-artwork-ready={quiet ? artworkReady : undefined}>
      {atmosphere === "daytime" && <SignatureSun enlarged={finalPreview} />}
      {!previewAtmosphere && <span className="home-banner-stars" aria-hidden="true" />}
      <canvas ref={water} className="home-banner-water" width={WATER_WIDTH} height={WATER_HEIGHT} aria-hidden="true" />
      {atmosphere !== "daytime" && <MastheadScenery atmosphere={atmosphere} />}
      {!previewAtmosphere && (
        <span className="home-banner-local-celestial"
          style={{ insetInlineStart: `${MASTHEAD_SUN_X * 100}%` }} aria-hidden="true">
          <MastheadScenery atmosphere="morning" local />
          <MastheadScenery atmosphere="evening" local />
          <MastheadScenery atmosphere="night" local />
        </span>
      )}
      <div className="home-banner-track" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <span className="home-banner-pair" key={index}>
            <Image className={wordmarkClasses[homepage]} src={wordmark} width={207} height={48} alt="" unoptimized loading={quiet ? "eager" : undefined} />
            <Mascot className="home-banner-lion" pose="run" facing="left" rays={atmosphere === "night" ? undefined : atmosphere === "daytime" ? "full" : "soft"} />
          </span>
        ))}
      </div>
      {href && <Link href={href} onNavigate={onNavigate} aria-label="SimbaCasa home" className="home-banner-link" />}
      {showSelector && <div className="home-atmosphere-selector">
        <label>
          <span className="sr-only">Homepage atmosphere</span>
          <select value={livingSkyStops.some(stop => stop.hour === manual) ? manual! : manual === null ? "auto" : "custom"} onChange={event => {
            const value = event.currentTarget.value;
            setManual(value === "auto" ? null : Number(value));
          }}>
            <option value="auto">Local time</option>
            <option value="custom" disabled>Custom time</option>
            {livingSkyStops.map(stop => <option key={stop.hour} value={stop.hour}>{stop.label}</option>)}
          </select>
        </label>
        <input aria-label="Review time of day" type="range" min="0" max="24" step="0.05"
          value={manual ?? 13} onChange={event => setManual(Number(event.currentTarget.value))} />
      </div>}
      <button type="button" className="home-banner-toggle" onClick={() => setPaused(!paused)}
        aria-label={paused ? "Play banner animation" : "Pause banner animation"}>
        <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
      </button>
    </div>
  );
}

function SignatureSun({ enlarged }: { enlarged: boolean }) {
  return (
    <svg className={enlarged ? "home-banner-sun origin-top scale-115" : "home-banner-sun"} style={{ insetInlineStart: `${MASTHEAD_SUN_X * 100}%` }} aria-hidden="true" viewBox="0 0 32 32" shapeRendering="crispEdges">
      <path fill="#ffc055" d="M12 5h8v2h3v3h2v3h2v5h-2v3h-2v2h-3v2h-8v-2H9v-2H7v-3H5v-5h2v-3h2V7h3z" />
      <path fill="#ffcc5e" d="M15 0h2v4h-2zM3 3h3v2h2v2H6V5H3zm23 0h3v2h-3v2h-2V5h2zM0 14h4v2H0zm28 0h4v2h-4zM6 24h2v2H6v2H3v-2h3zm18 0h2v2h3v2h-3v-2h-2zM15 28h2v4h-2z" />
    </svg>
  );
}

function MastheadScenery({ atmosphere, local = false }: { atmosphere: Exclude<MastheadAtmosphere, "daytime">; local?: boolean }) {
  const scene = {
    morning: <>
      <path fill="#f4dfa1" d="M29 5h10v2h4v3h3v3h2v5H20v-5h2v-3h3V7h4z" />
      <path className="home-banner-celestial-reflection" fill="#f4dfa1" d="M16 19h36v1H16zm8 3h20v1H24zm6 3h9v1h-9z" />
    </>,
    evening: <>
      <path fill="#e9bd89" d="M39 10h10v2h4v3h3v3h2v4H30v-4h2v-3h3v-3h4z" />
      <path className="home-banner-celestial-reflection" fill="#e9bd89" d="M23 23h37v1H23zm13 2h17v1H36z" />
      {!local && <path fill="#174d55" d="M2 22v-4h5v-2h3v6h4v-7h-2v-3h2v-2h2V3h1v7h2v2h2v3h-2v7h5v-4h5v4h5v-2h4v2z" />}
    </>,
    night: <>
      <path fill="#f7d983" d="M50 4h6v2h-4v3h-2v5h2v2h5v-2h2v4h-3v2h-7v-2h-3v-3h-2V9h2V6h4z" />
      <path fill="#f4dfa1" opacity=".73" d="M12 5h1v2h2v1h-2v2h-1V8h-2V7h2zm17 3h2v2h-2zM5 16h1v2H5zm33-3h2v2h-2z" />
      {!local && <path className="home-banner-celestial-reflection" fill="#86c8c3" d="M37 21h25v1H37zm8 3h12v1H45z" />}
    </>,
  };
  return <svg className="home-banner-scenery" data-celestial={atmosphere} aria-hidden="true" viewBox={local ? atmosphere === "morning" ? "13 0 42 27" : atmosphere === "evening" ? "20 3 43 26" : "34 0 30 26" : "0 0 64 26"} shapeRendering="crispEdges">
    {scene[atmosphere]}
  </svg>;
}
