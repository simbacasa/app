"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { HouseRulesTrigger } from "@/components/house-rules-dialog";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { pageScrollRegion } from "@/lib/app-scroll";
import { drawStoryScene, STORY_DOOR, STORY_ROUTE, STORY_SCENE_HEIGHT, type StoryArt } from "@/lib/story-scene";
import styles from "./homepage-story.module.css";

const CHAPTERS = [
  { id: "berlin", title: "Born in Berlin.", text: "What started as a small group grew into a community of around 17,000 people.", image: "/about/berlin-dinner-graphite.webp", width: 1536, height: 1024, alt: "Friends sharing a meal by an open window overlooking hills." },
  { id: "pride", title: "Lions live in prides.", text: "They look out for one another and find strength in being together.", image: "/brand/simbacasa-refined-lion.webp", width: 506, height: 514, alt: "The SimbaCasa lion" },
  { id: "home", title: "Home to Home", text: "Sharing more than just a space.", image: "/landing/principles/home-to-home-balanced.webp", width: 352, height: 352, alt: "" },
  { id: "people", title: "People to People", text: "A community built on trust.", image: "/landing/principles/people-to-people.webp", width: 264, height: 264, alt: "" },
  { id: "fair", title: "Fair & Accessible", text: "Living spaces within reach.", image: "/landing/principles/fair-and-accessible.webp", width: 264, height: 264, alt: "" },
] as const;

const SOURCES = {
  lion: "/brand/publishing/lion-sprites.png",
  lioness: "/brand/story/lioness-sprites.png",
  berlin: "/brand/story/berlin.png",
  street: "/brand/story/street.png",
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The walk below the NoticeGlobe. Scrolling takes the lion from Berlin to a house, where the last window waits. */
export function HomepageStory({ action, needsInvitation }: { action: { label: string; href: string; message: string } | null; needsInvitation: boolean }) {
  const story = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!story.current || !stage.current || !canvas.current || !skip.current) return;
    const section = story.current, strip = stage.current, element = canvas.current, skipButton = skip.current;
    const maybeContext = element.getContext("2d");
    if (!maybeContext) return;
    const context = maybeContext;
    const chapters = [...section.querySelectorAll<HTMLElement>("[data-chapter]")];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let zoom = 2, view = 200;
    /** Pairs of a scroll position and the lion's place there. */
    let path: [number, number][] = [];
    let x = -44, speed = 0, stride = 0, rest = 0, there = 0, right = true, last = 0, request = 0, painted = "";

    const scrolled = () => pageScrollRegion().scrollTop;
    const visibleHeight = () => {
      const region = pageScrollRegion();
      return region === document.documentElement ? window.innerHeight : region.clientHeight;
    };

    function measure() {
      const height = visibleHeight(), width = section.clientWidth;
      zoom = width >= 900 && height >= 740 ? 3 : 2;
      view = Math.ceil(width / zoom);
      if (element.width !== view * zoom || element.height !== STORY_SCENE_HEIGHT * zoom) {
        element.width = view * zoom;
        element.height = STORY_SCENE_HEIGHT * zoom;
        painted = "";
      }
      const stageHeight = STORY_SCENE_HEIGHT * zoom, room = height - stageHeight;
      section.style.setProperty("--stage", `${stageHeight}px`);
      // Above the bottom menu the page has less room than the screen.
      if (pageScrollRegion() === document.documentElement) section.style.removeProperty("--screen");
      else section.style.setProperty("--screen", `${height}px`);

      for (const chapter of chapters) {
        const parts = [...chapter.firstElementChild!.children].map(child => child.getBoundingClientRect());
        const tall = Math.max(...parts.map(part => part.bottom)) - Math.min(...parts.map(part => part.top)) + 40;
        // A chapter stands still for a moment while the lion walks on, but only where all of it fits.
        chapter.toggleAttribute("data-hold", chapter.dataset.chapter !== "door" && !still.matches && tall <= room);
      }
      const region = pageScrollRegion();
      const offset = region.scrollTop - (region === document.documentElement ? 0 : region.getBoundingClientRect().top);
      const top = (target: HTMLElement) => target.getBoundingClientRect().top + offset;
      path = [[top(section) - height, -44]];
      for (const chapter of chapters) {
        const name = chapter.dataset.chapter as keyof typeof STORY_ROUTE;
        const [from, to] = STORY_ROUTE[name];
        const start = top(chapter) - room * (name === "door" ? 0.15 : 0.25);
        path.push([start, from]);
        if (name !== "door") path.push([Math.max(start + 40, top(chapter) + chapter.offsetHeight - room), to]);
      }
    }

    function placeAt(position: number) {
      if (position <= path[0][0]) return path[0][1];
      for (let i = 1; i < path.length; i++) {
        const [from, a] = path[i - 1], [to, b] = path[i];
        if (position < to) return a + (b - a) * (position - from) / (to - from);
      }
      return STORY_DOOR;
    }

    const art = {} as StoryArt;
    function tick(now: number) {
      request = requestAnimationFrame(tick);
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const goal = placeAt(scrolled()), gap = goal - x;
      let moving = false;
      if (still.matches) {
        x = goal; rest = 9; there = goal >= STORY_DOOR ? 9 : 0;
      } else {
        // Speeds up and slows down softly. Even a jump to the door takes only about a second.
        speed += (clamp(gap * 5, -2600, 2600) - speed) * (1 - Math.exp(-seconds * 11));
        if (Math.abs(gap) < 0.4 && Math.abs(speed) < 6) { x = goal; speed = 0; }
        x += speed * seconds;
        moving = Math.abs(speed) > 5;
        if (moving && Math.abs(gap) > 2) right = speed > 0;
        stride += Math.min(0.045, Math.abs(speed) * seconds / 62);
        rest = moving ? 0 : rest + seconds;
        there = x >= STORY_DOOR - 1 ? there + seconds : 0;
      }
      skipButton.hidden = x > 1850;
      const key = still.matches ? `${x} ${view} ${zoom}` : "";
      if (key && key === painted) return;
      painted = key;
      drawStoryScene(context, art, view, zoom, { x, moving, right: still.matches || right, stride, rest, there, time: still.matches ? 0 : now / 1000 });
    }

    let ready = false, visible = false, stopped = false;
    function run() {
      cancelAnimationFrame(request);
      if (!ready || !visible || stopped) return;
      last = performance.now();
      request = requestAnimationFrame(tick);
    }
    const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); });
    // An opened pin, a font or a picture above can move the story. Its places are read again each time.
    const size = new ResizeObserver(measure);
    measure();
    sight.observe(strip);
    size.observe(section);
    size.observe(section.closest("main") ?? document.body);
    window.addEventListener("resize", measure);
    still.addEventListener("change", measure);
    Promise.all(Object.entries(SOURCES).map(([name, src]) => {
      const image = new window.Image();
      image.src = src;
      art[name as keyof StoryArt] = image;
      return image.decode();
    })).then(() => { ready = true; run(); }, () => { strip.hidden = true; });

    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      sight.disconnect();
      size.disconnect();
      window.removeEventListener("resize", measure);
      still.removeEventListener("change", measure);
    };
  }, []);

  function goTo(name: keyof typeof STORY_ROUTE) {
    story.current?.querySelector(`[data-chapter="${name}"]`)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section id="principles" ref={story} aria-label="Our story" className={styles.story}>
      {CHAPTERS.map(({ id, title, text, image, width, height, alt }) => (
        <div key={id} data-chapter={id} className={styles.chapter}>
          <div className={styles.inner}>
            <StoryPicture className={`${styles.picture} ${id === "berlin" ? styles.wide : ""}`}>
              <Image src={image} width={width} height={height} alt={alt} sizes={id === "berlin" ? "(max-width: 700px) 270px, 520px" : "232px"} className="block h-auto w-full" />
            </StoryPicture>
            <div>
              <h2 className={`v6-display text-petrol ${styles.title}`}>{title}</h2>
              <p className={styles.lead}>{text}</p>
            </div>
          </div>
        </div>
      ))}

      <div data-chapter="door" className={styles.chapter}>
        <div className={`${styles.inner} ${styles.door}`}>
          <div className={styles.window}>
            <WindowTitleBar label="Welcome to SimbaCasa" className="landing-welcome-title" />
            <div className={styles.arrival}>
              <h2 className={`v6-display text-petrol ${styles.title}`}>{needsInvitation ? "Know someone in the community?" : "You're nearly home."}</h2>
              {(needsInvitation || action?.message) && <p className={styles.lead}>{needsInvitation ? "Ask them to invite you." : action?.message}</p>}
              <div className="flex flex-wrap justify-center gap-3">
                <Link href="/membership" className={`btn !min-h-12 ${needsInvitation ? "btn-primary" : "order-1 btn-secondary"}`}>How membership works</Link>
                {action && <Link href={action.href} prefetch={false} className={`btn !min-h-12 ${needsInvitation ? "btn-secondary" : "btn-primary"}`}>{action.label}</Link>}
              </div>
              <div className="flex flex-wrap justify-center gap-x-6">
                <Link href="/about" className="v6-link inline-flex min-h-11 items-center font-retro text-lg text-petrol">More about SimbaCasa</Link>
                <HouseRulesTrigger label="Our House Rules" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div ref={stage} className={styles.stage}>
        <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
        <button ref={skip} type="button" onClick={() => goTo("door")} aria-label="Skip to the door" className={`btn btn-secondary ${styles.skip}`}>
          Skip<span className="-ml-1 max-sm:hidden">to the door</span>
        </button>
      </div>
    </section>
  );
}

/** The drawing arrives in blocks, like a picture loading on an old computer. Without scripts or motion it is simply there. */
function StoryPicture({ children, className }: { children: ReactNode; className: string }) {
  const cover = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = cover.current, context = canvas?.getContext("2d");
    if (!canvas || !context || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Pictures already on the screen stay as they are.
    if (canvas.parentElement!.getBoundingClientRect().top < window.innerHeight) return;
    const side = canvas.width;
    const order = Array.from({ length: side * side }, (_, i) => i).sort((a, b) => (a * 7919) % 1297 - (b * 7919) % 1297);
    context.fillStyle = getComputedStyle(canvas).color;
    context.fillRect(0, 0, side, side);
    let request = 0, began = 0, cleared = 0;
    function tick(now: number) {
      began ||= now;
      const part = Math.floor(Math.min(1, (now - began) / 700) * 14) / 14;
      for (const end = part * order.length; cleared < end; cleared++) context!.clearRect(order[cleared] % side, Math.floor(order[cleared] / side), 1, 1);
      if (part < 1) request = requestAnimationFrame(tick);
    }
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sight.disconnect();
      request = requestAnimationFrame(tick);
    }, { rootMargin: "0px 0px -30% 0px" });
    sight.observe(canvas);
    return () => { sight.disconnect(); cancelAnimationFrame(request); context.clearRect(0, 0, side, side); };
  }, []);
  return <div className={className}>{children}<canvas ref={cover} width={36} height={36} aria-hidden="true" className={styles.cover} /></div>;
}
