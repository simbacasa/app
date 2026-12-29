"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import { HouseRulesTrigger } from "@/components/house-rules-dialog";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { pageScrollRegion } from "@/lib/app-scroll";
import { drawLion } from "@/lib/scene-objects";
import { drawStoryScene, GUEST_START, startEdge, STORY_DOOR, STORY_ROUTE, STORY_SCENE_HEIGHT, STORY_STOPS, type StoryArt } from "@/lib/story-scene";
import styles from "./homepage-story.module.css";

/** What the globe is asked for when the walk begins: turn to Berlin, then say where its pin is on the screen. */
export const CALL_FROM_BERLIN = "simbacasa:berlin";
export type CallFromBerlin = CustomEvent<{ ready: (pin: { x: number; y: number }) => void }>;

/** `more` is left out of the earlier homepage walk. */
const CHAPTERS = [
  { id: "home", title: "Home to Home", text: "Sharing more than just a space.", more: "Born in Berlin, now over 17,000 people.", image: "/landing/principles/home-to-home-balanced.webp" },
  { id: "people", title: "People to People", text: "A community built on trust.", more: "Every application is read with care, because the people make this place.", image: "/landing/principles/people-to-people.webp" },
  { id: "fair", title: "Fair & Accessible", text: "Living spaces within reach.", more: "Fair rents and no commission.", image: "/landing/principles/fair-and-accessible.webp" },
] as const;

const SOURCES = {
  lion: "/brand/publishing/lion-sprites.png",
  lioness: "/brand/story/lioness-sprites.png",
  berlin: "/brand/story/berlin.png",
  street: "/brand/story/street.png",
};

/** How far a chapter has arrived, from 0 to 1: first the drawing, then the title word by word, then the sentence. */
const ARRIVAL = { picture: 0.4, title: [0.44, 0.64], text: [0.7, 0.93], pop: [0.6, 0.96], cards: [0.96, 1], seconds: 1.6, guest: 2.2 } as const;
/** The drawing arrives in blocks, like a picture loading on an old computer. */
const BLOCKS = 36;
const BLOCK_ORDER = Array.from({ length: BLOCKS * BLOCKS }, (_, i) => i)
  .map(block => [block, Math.imul(block + 1, 2654435761) >>> 7 & 4095 ^ (block * 1103) & 4095])
  .sort((a, b) => a[1] - b[1]).map(([block]) => block);

type Arrival = { element: HTMLElement; inner: HTMLElement; cover: CanvasRenderingContext2D | null; steps: [HTMLElement, number][]; /** How much of the chapter has to be seen before each step may come, on an invitation. */ needs: number[]; picture: number; from: number; top: number; stay: number; value: number; cleared: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The walk below the NoticeGlobe. Scrolling takes the lion from Berlin to a house, where the last window waits. */
export function HomepageStory({ action = null, needsInvitation = false, guest = false, invitation, examples }: {
  action?: { label: string; href: string; message: string } | null;
  needsInvitation?: boolean;
  /** Came to the homepage from their invite link and hasn't signed in yet. */
  guest?: boolean;
  /** For someone with an invite link: what they see first, a few imagined posts and the sign-in at the door. The lion is given their letter at the start and the key at the door. */
  invitation?: { inviter: string | null; opening: ReactNode; signIn: ReactNode; /** Stays next to the sign-in, together with the Privacy Notice. */ note: string };
  /** A few imagined posts. With them the homepage has the same walk as an invitation, and the lion jumps off the globe into it. */
  examples?: ReactNode[];
}) {
  const invited = Boolean(invitation), visitor = !invited && Boolean(examples);
  /** Both take the shorter way, stop by stop. */
  const calm = invited || visitor;
  const story = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const jumper = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!story.current || !stage.current || !canvas.current || !skip.current) return;
    const section = story.current, strip = stage.current, element = canvas.current, skipButton = skip.current;
    const maybeContext = element.getContext("2d");
    if (!maybeContext) return;
    const context = maybeContext;
    const chapters = [...section.querySelectorAll<HTMLElement>("[data-chapter]")];
    // On the homepage the first drawing already follows below the globe. An invitation has the first screen to itself.
    const early = calm ? null : chapters[0];
    const opening = section.querySelector<HTMLElement>("[data-opening]");
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const arrivals = chapters.map((element): Arrival => {
      const steps = (["title", "text", "pop"] as const).flatMap(part => {
        const words = [...element.querySelectorAll<HTMLElement>(`[data-arrives="${part}"]`)], [from, to] = ARRIVAL[part === "pop" && words.length > 1 ? "cards" : part];
        return words.map((word, i): [HTMLElement, number] => [word, from + (to - from) * i / Math.max(1, words.length - 1)]);
      });
      const cover = element.querySelector("canvas")?.getContext("2d") ?? null;
      return { element, inner: element.firstElementChild as HTMLElement, cover, steps, needs: [], picture: 0, from: element === early ? 0.1 : 0.4, top: 0, stay: 0, value: 1, cleared: BLOCK_ORDER.length };
    });
    const door = calm ? STORY_STOPS.door : STORY_DOOR;
    let zoom = 2, view = 200, stageRoom = 600;
    /** Pairs of a scroll position and the lion's place there. */
    let path: [number, number][] = [];
    /** Where an calm guest's lion is heading, the last scroll position and direction, and how long the page has been still. */
    let place: number = GUEST_START, before = 0, down = true, quiet = 0;
    let x = visitor ? GUEST_START : invited ? -44 : 6, speed = 0, stride = 0, rest = 0, there = 0, hello = 0, right = true, last = 0, request = 0, painted = "";

    /** On the homepage the lion comes from the globe: it waits for the strip to show, asks for Berlin's pin and jumps. */
    let jump: "waiting" | "asked" | "flying" | "landed" = visitor && !still.matches ? "waiting" : "landed", air = 0, pin = { x: 0, y: 0 };

    const scrolled = () => pageScrollRegion().scrollTop;
    const visibleHeight = () => {
      const region = pageScrollRegion();
      return region === document.documentElement ? window.innerHeight : region.clientHeight;
    };

    function measure() {
      const height = visibleHeight(), width = section.clientWidth;
      // Every drawn pixel covers whole pixels of the screen, so the strip can be lower on phones, above all held sideways, and stay crisp.
      zoom = Math.round((height < 500 ? 1 : width < 700 ? 1.5 : 2) * devicePixelRatio);
      const scale = zoom / devicePixelRatio;
      view = Math.ceil(width / scale);
      if (element.width !== view * zoom || element.height !== STORY_SCENE_HEIGHT * zoom) {
        element.width = view * zoom;
        element.height = STORY_SCENE_HEIGHT * zoom;
        element.style.width = `${view * scale}px`;
        painted = "";
      }
      if (opening) opening.style.setProperty("--above", `${Math.max(0, Math.round(section.getBoundingClientRect().top + scrolled() - (pageScrollRegion() === document.documentElement ? 0 : pageScrollRegion().getBoundingClientRect().top)))}px`);
      const stageHeight = STORY_SCENE_HEIGHT * scale, room = height - stageHeight;
      stageRoom = room;
      section.style.setProperty("--stage", `${stageHeight}px`);
      // Above the bottom menu the page has less room than the screen.
      if (pageScrollRegion() === document.documentElement) section.style.removeProperty("--screen");
      else section.style.setProperty("--screen", `${height}px`);

      /** How far below the top edge the first stop of the homepage comes to stand. */
      let rise = 0;
      /** The free space below a stop, which the next one may use. */
      let below = opening ? opening.offsetTop + opening.offsetHeight - (opening.lastElementChild as HTMLElement).offsetTop - (opening.lastElementChild as HTMLElement).offsetHeight : 0;
      for (const chapter of chapters) {
        const parts = [...chapter.firstElementChild!.children] as HTMLElement[], boxes = parts.map(part => part.getBoundingClientRect());
        // The window at the door is measured in the layout, because it is drawn smaller until it has popped up.
        const tall = 40 + (chapter.dataset.chapter === "door" ? parts[0].offsetHeight : Math.max(...boxes.map(box => box.bottom)) - Math.min(...boxes.map(box => box.top)));
        // A chapter stands still for a moment while the lion walks on, but only where all of it fits.
        chapter.toggleAttribute("data-hold", !still.matches && tall <= room);
        // On an invitation the stops move together, so the next one shows up while the last one is leaving.
        if (calm) {
          const blank = Math.max(0, (room - tall) / 2 + 20);
          chapter.style.marginBlockStart = `${-Math.round(clamp(below + blank - Math.max(96, room * 0.2), 0, chapter !== chapters[0] ? room * 0.6 : visitor ? 0 : blank))}px`;
          below = blank;
          // Each part only comes once it can be seen above the strip: words as a whole, drawings and cards by half.
          const arrival = arrivals[chapters.indexOf(chapter)], start = arrival.inner.getBoundingClientRect().top;
          const seen = (part: HTMLElement, share: number) => { const box = part.getBoundingClientRect(); return box.top - start + box.height * share; };
          arrival.needs = arrival.steps.map(([step]) => seen(step, step.dataset.arrives === "pop" ? 0.5 : 1));
          arrival.picture = arrival.cover ? seen(arrival.cover.canvas, 0.5) : 0;
          arrival.from = chapter.dataset.chapter === "door" ? blank / room + 0.08 : (arrival.cover ? arrival.picture : arrival.needs[0] ?? 0) / room;
        }
        // The first drawing follows right below the globe and rises to the middle, where the others already are.
        if (!invited && chapter === chapters[0]) chapter.style.setProperty("--rise", `${rise = Math.max(20, Math.floor((room - tall) / 2) + 20)}px`);
      }
      const region = pageScrollRegion();
      const offset = region.scrollTop - (region === document.documentElement ? 0 : region.getBoundingClientRect().top);
      const top = (target: HTMLElement) => target.getBoundingClientRect().top + offset;
      for (const arrival of arrivals) {
        arrival.top = top(arrival.element);
        arrival.stay = arrival.element.offsetHeight - arrival.inner.offsetHeight - (parseFloat(getComputedStyle(arrival.inner).top) || 0);
      }
      // One thing at a time: nothing in the strip moves while a stop is read.
      if (calm) {
        path = [[0, GUEST_START]];
        let from: number = GUEST_START, leaves = 0;
        for (const chapter of chapters) {
          const to = STORY_STOPS[chapter.dataset.chapter as keyof typeof STORY_STOPS], start = top(chapter);
          // The first stop of the homepage is in the middle while the globe is still leaving.
          if (visitor && chapter === chapters[0]) path.push([Math.min(start - room * 0.6, start - rise - 60), from], [start - rise, to]);
          else path.push([Math.min(leaves + room * 0.08, start - 40), from], [start - room * 0.1, to]);
          from = to;
          leaves = Math.max(start, start + chapter.offsetHeight - room);
        }
        return;
      }
      path = [[top(section) - height, 6]];
      for (const chapter of chapters) {
        const name = chapter.dataset.chapter as keyof typeof STORY_ROUTE;
        const [from, to] = STORY_ROUTE[name];
        const start = top(chapter) - room * (name === "door" ? 0.15 : chapter === early ? 0.7 : 0.25);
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
      return door;
    }

    /** On an invitation the lion finishes its way when the scrolling stops, so it never waits in the middle of the pride. */
    function placeOfGuest(position: number, seconds: number) {
      const goal = placeAt(position);
      if (still.matches) return goal;
      if (position !== before) {
        down = position > before;
        before = position;
        quiet = 0;
        place = down ? Math.max(place, goal) : Math.min(place, goal);
      } else if ((quiet += seconds) > 0.15) {
        const stops = [GUEST_START, ...Object.values(STORY_STOPS)];
        place = (down ? stops.find(stop => stop >= place) : stops.findLast(stop => stop <= place)) ?? place;
      }
      return place;
    }

    /** Shows a chapter as far as it has arrived. */
    function show(arrival: Arrival) {
      const { cover, steps, value } = arrival;
      if (cover) {
        const goal = Math.floor(clamp(value / ARRIVAL.picture, 0, 1) * 16) / 16 * BLOCK_ORDER.length;
        if (goal < arrival.cleared) {
          cover.fillRect(0, 0, BLOCKS, BLOCKS);
          arrival.cleared = 0;
        }
        cover.globalCompositeOperation = "source-in";
        cover.fillStyle = getComputedStyle(section).backgroundColor;
        cover.fillRect(0, 0, BLOCKS, BLOCKS);
        cover.globalCompositeOperation = "source-over";
        for (; arrival.cleared < goal; arrival.cleared++) cover.clearRect(BLOCK_ORDER[arrival.cleared] % BLOCKS, Math.floor(BLOCK_ORDER[arrival.cleared] / BLOCKS), 1, 1);
      }
      for (const [step, from] of steps) step.toggleAttribute("data-waiting", value < from);
    }

    /** How far a stop on an invitation may arrive while only `seen` pixels of it are above the strip. */
    function guestGoal({ steps, needs, picture }: Arrival, seen: number) {
      if (seen < picture) return 0;
      const hidden = steps.filter((_, i) => seen < needs[i]).map(([, from]) => from);
      return hidden.length ? Math.max(0, Math.min(...hidden) - 0.02) : 1;
    }

    /** Scrolling brings the drawing. Once it stands, the words follow by themselves, so nobody who stops is left with half a chapter. */
    function arrive(position: number, seconds: number, first = false) {
      for (const [i, arrival] of arrivals.entries()) {
        const past = (position + stageRoom - arrival.top) / stageRoom;
        const gone = (position - arrival.top - arrival.stay) / stageRoom;
        let value = arrival.value;
        if (still.matches || gone >= 1 || (first && past > (calm ? arrival.from : 0))) value = 1;
        else if (first || past <= 0) value = 0;
        else {
          const door = arrival.element.dataset.chapter === "door";
          const goal = calm && !door ? guestGoal(arrival, past * stageRoom) : past >= (door ? (calm ? arrival.from + 0.25 : 0.6) : arrival.from + 0.45) ? 1 : clamp((past - arrival.from) / 0.45, 0, 1) * ARRIVAL.picture;
          // Without a drawing the words start right away, and the window at the door pops up at once.
          const start = arrival.cover || goal === 0 ? value : Math.max(value, door && goal === 1 ? 1 : ARRIVAL.picture);
          // Someone who scrolls fast is already deep in the chapter, so it arrives faster.
          const hurry = 1 + 4 * clamp(calm ? gone / 0.3 : (past - 0.85) / 0.35, 0, 1);
          value = Math.max(value, Math.min(goal, start + seconds * hurry / (calm ? ARRIVAL.guest : ARRIVAL.seconds)));
        }
        // The paper may still be changing its colour behind a drawing that is only half there or still to come.
        if (value !== arrival.value || (calm && arrival.cover && past > 0 && value < ARRIVAL.picture)) { arrival.value = value; show(arrival); }
        // A chapter fades on its way out while the next one is already arriving.
        const next = calm ? arrivals[i + 1] : undefined;
        const fade = still.matches || (calm ? !next : !arrival.cover) ? 1
          : 1 - (next ? clamp(((position + stageRoom - next.top) / stageRoom - next.from - 0.2) / 0.35, 0, 1) : clamp((gone - 0.15) / 0.5, 0, 1));
        arrival.inner.style.opacity = fade === 1 ? "" : fade.toFixed(2);
      }
      if (calm) {
        // Below the globe the paper stays the same until the globe is gone.
        const now = arrivals.findLast(({ top }, i) => position > top - stageRoom * (visitor && i === 0 ? 0.03 : 0.55))?.element.dataset.chapter ?? "";
        if (section.dataset.now !== now) section.dataset.now = now;
      }
      if (opening) opening.style.opacity = still.matches ? "" : (1 - clamp((position / stageRoom - 0.3) / 0.5, 0, 1)).toFixed(2);
    }
    /** Someone who tabs ahead sees what they reach. */
    function reach(event: FocusEvent) {
      const arrival = arrivals.find(({ element }) => element.contains(event.target as Node));
      if (arrival && arrival.value < 1) { arrival.value = 1; show(arrival); }
    }

    const art = {} as StoryArt;
    /** Draws the lion in the air, on its way from the pin to its place in the strip. */
    function leap(position: number, seconds: number) {
      const box = strip.getBoundingClientRect(), css = zoom / devicePixelRatio, flyer = jumper.current!;
      const land = () => { jump = "landed"; flyer.hidden = true; };
      /** Nobody waits for the lion: if the globe can't help or was scrolled past, it walks in from the left. */
      const walkIn = () => { land(); x = -44; };
      if (still.matches) { land(); return; }
      if (jump !== "flying" && position > path[2][0] + stageRoom * 0.3) { walkIn(); return; }
      if (jump === "waiting") {
        const region = pageScrollRegion(), bottom = visibleHeight() + (region === document.documentElement ? 0 : region.getBoundingClientRect().top);
        if (box.top > bottom - box.height * 0.4) return;
        jump = "asked";
        air = 0;
        window.dispatchEvent(new CustomEvent(CALL_FROM_BERLIN, { detail: { ready: (place: typeof pin) => {
          if (jump !== "asked") return;
          pin = { x: place.x, y: place.y + scrolled() };
          jump = "flying";
          air = 0;
        } } }) satisfies CallFromBerlin);
        return;
      }
      air += seconds;
      if (jump === "asked") { if (air > 2) walkIn(); return; }
      // First it pops out of the pin, then it jumps in an arc.
      const out = clamp(air / 0.3, 0, 1), way = clamp((air - 0.45) / 0.85, 0, 1), size = Math.max(1, Math.round(zoom * (0.4 + 0.6 * out)));
      if (way === 1) { land(); return; }
      if (flyer.width !== 48 * size) { flyer.width = 48 * size; flyer.height = 30 * size; flyer.style.width = `${flyer.width / devicePixelRatio}px`; }
      const from = { x: pin.x, y: pin.y - position - 6 }, to = { x: box.left + (GUEST_START + 20 - startEdge(view)) * css, y: box.top + (80 - (90 - STORY_SCENE_HEIGHT)) * css };
      const pen = flyer.getContext("2d")!;
      pen.setTransform(size, 0, 0, size, 0, 0);
      pen.clearRect(0, 0, 48, 30);
      pen.imageSmoothingEnabled = false;
      drawLion(pen, art.lion, 4, 30, way ? "walk" : "stand", to.x > from.x, way * 1.2);
      const left = from.x + (to.x - from.x) * way, feet = from.y + (to.y - from.y) * way * way - Math.sin(Math.PI * way) * 46;
      flyer.hidden = false;
      flyer.style.translate = `${Math.round(left - 24 * size / devicePixelRatio)}px ${Math.round(feet - 30 * size / devicePixelRatio)}px`;
    }
    function tick(now: number) {
      request = requestAnimationFrame(tick);
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const position = scrolled();
      arrive(position, seconds);
      if (jump !== "landed") leap(position, seconds);
      const wanted = calm ? placeOfGuest(position, seconds) : placeAt(position), goal = jump === "landed" ? wanted : GUEST_START, gap = goal - x;
      let moving = false;
      if (still.matches) {
        x = goal; rest = 9; hello = 9; there = goal >= door ? 9 : 0;
      } else {
        // Speeds up and slows down softly. An calm guest's lion strolls from stop to stop and only hurries when several were skipped.
        const pace = calm ? Math.max(140, (Math.abs(gap) - 150) * 1.6) : 2600;
        speed += (clamp(gap * 5, -pace, pace) - speed) * (1 - Math.exp(-seconds * 20));
        if (Math.abs(gap) < 0.4 && Math.abs(speed) < 6) { x = goal; speed = 0; }
        x += speed * seconds;
        moving = Math.abs(speed) > 5;
        if (moving && Math.abs(gap) > 2) right = speed > 0;
        stride += Math.min(0.045, Math.abs(speed) * seconds / 62);
        rest = moving ? 0 : rest + seconds;
        if (x >= GUEST_START - 1 && jump === "landed") hello += seconds;
        there = x >= door - 1 ? there + seconds : 0;
      }
      skipButton.hidden = x > door - 220;
      const resting = still.matches || (calm && jump !== "flying" && !moving && rest > 1 && hello > 3 && (there === 0 || there > 5));
      const key = resting ? `${x} ${view} ${zoom} ${jump}` : "";
      if (key && key === painted) return;
      painted = key;
      drawStoryScene(context, art, view, zoom, { x, moving, right: still.matches || right, stride, rest, there, invited, visitor, away: jump !== "landed", hello, time: still.matches || (calm && there === 0) ? 0 : now / 1000 });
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
    section.addEventListener("focusin", reach);
    window.addEventListener("resize", measure);
    still.addEventListener("change", measure);
    Promise.all(Object.entries(SOURCES).map(([name, src]) => {
      const image = new window.Image();
      image.src = src;
      art[name as keyof StoryArt] = image;
      return image.decode();
    })).then(() => { if (stopped) return;
      // The chapters have their height only now, so a direct link to the door goes there again.
      if (location.hash === "#door") section.querySelector("#door")?.scrollIntoView();
      ready = true; arrive(scrolled(), 0, true); run();
    }, () => { strip.hidden = true; });

    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      sight.disconnect();
      size.disconnect();
      section.removeEventListener("focusin", reach);
      window.removeEventListener("resize", measure);
      still.removeEventListener("change", measure);
    };
  }, [calm, invited, visitor]);

  const twoWays = visitor && needsInvitation;
  const title = invitation || guest ? "Come on in." : twoWays ? "There are two ways in." : needsInvitation ? "Know someone in the community?" : "You’re nearly home.";
  const lead = invitation ? `${invitation.inviter ? `${invitation.inviter}’s` : "Your"} invitation got you here. Connect through Telegram and apply to join SimbaCasa.`
    : needsInvitation ? "Ask them to invite you." : guest ? "Your invitation got you here. Connect through Telegram and apply to join SimbaCasa." : action?.message;

  const doorLinkText = `font-retro text-petrol ${calm ? "text-base sm:text-lg" : "text-lg"}`, doorLink = `v6-link inline-flex min-h-11 items-center ${doorLinkText}`;

  function goTo(name: keyof typeof STORY_STOPS) {
    story.current?.querySelector(`[data-chapter="${name}"]`)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section id="principles" ref={story} aria-label="Our story" data-invited={calm || undefined} className={styles.story}>
      {invitation && <div data-opening className={styles.opening}>
        {invitation.opening}
        <button type="button" onClick={() => goTo("home")} className="btn btn-primary !min-h-12">Come along <span aria-hidden="true" className={styles.down}>↓</span></button>
      </div>}
      {CHAPTERS.map(({ id, title, text, more, image }, i) => (
        <Fragment key={id}><div data-chapter={id} data-first={(!invited && i === 0) || undefined} data-turned={(calm && i === 1) || undefined} className={styles.chapter}>
          <div className={styles.inner}>
            <div className={styles.picture}>
              <Image src={image} width={264} height={264} alt="" sizes="232px" className="block h-auto w-full" />
              <canvas width={BLOCKS} height={BLOCKS} aria-hidden="true" className={styles.cover} />
            </div>
            <div>
              <h2 className={`v6-display text-petrol ${styles.title}`}><Words part="title" text={title} /></h2>
              <p className={styles.lead}><Words part="text" text={calm ? `${text} ${more}` : text} /></p>
            </div>
          </div>
        </div>
        {id === "home" && examples && <div data-chapter="peek" className={styles.chapter}>
          <div className={`${styles.inner} ${styles.peek}`}>
            <div>
              <h2 className={`v6-display text-petrol ${styles.title}`}><Words part="title" text="Take a peek inside." /></h2>
              <p className={styles.lead}><Words part="text" text="Got a home to share? Looking for one? Or fancy a swap for a while?" /></p>
            </div>
            <ul className={styles.cards}>{examples.map((card, n) => <li key={n} data-arrives="pop">{card}</li>)}</ul>
          </div>
        </div>}
        </Fragment>
      ))}

      <div id={calm ? "door" : undefined} data-chapter="door" className={styles.chapter}>
        <div className={`${styles.inner} ${styles.door}`}>
          <div data-arrives="pop" className={styles.window}>
            <WindowTitleBar label="Welcome to SimbaCasa" className="landing-welcome-title" />
            <div className={styles.arrival}>
              <h2 className={`v6-display text-petrol ${styles.title}`}>{title}</h2>
              {twoWays ? <ul className={styles.ways}>
                <li><strong>Know a member?</strong> Ask them to invite you.</li>
                <li><strong>Already in our Telegram group?</strong> You can apply right away.</li>
              </ul> : lead && <p className={styles.lead}>{lead}</p>}
              {invitation ? <><div className="w-full max-w-64">{invitation.signIn}</div><p className="text-balance text-sm text-ink-muted">{invitation.note}</p></> : <div className="flex flex-wrap justify-center gap-3">
                <Link href="/membership" className={`btn !min-h-12 ${needsInvitation ? "btn-primary" : "order-1 btn-secondary"}`}>How membership works</Link>
                {action && <Link href={guest ? `${action.href}#door` : action.href} prefetch={false} className={`btn !min-h-12 ${needsInvitation ? "btn-secondary" : "btn-primary"}`}>{twoWays && action.href.startsWith("/sign-in") ? "Sign in with Telegram" : action.label}</Link>}
              </div>}
              <div className={`flex flex-wrap justify-center ${calm ? "gap-x-3 sm:gap-x-6" : "gap-x-6"}`}>
                <Link href="/about" className={doorLink}>More about SimbaCasa</Link>
                <HouseRulesTrigger label={calm ? "House Rules" : "Our House Rules"} className={calm ? doorLinkText : undefined} />
                {invited && <Link href="/legal#privacy" className={doorLink}>Privacy Notice</Link>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {visitor && <canvas ref={jumper} hidden aria-hidden="true" className={styles.jumper} />}
      <div ref={stage} className={styles.stage}>
        <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
        <button ref={skip} type="button" onClick={() => goTo("door")} aria-label="Skip to the door" className={`btn btn-secondary ${styles.skip}`}>
          Skip<span className="-ml-1 max-sm:hidden">to the door</span>
        </button>
      </div>
    </section>
  );
}

/** Each word can arrive on its own. Without scripts or motion the text is simply there. */
function Words({ text, part }: { text: string; part: "title" | "text" }) {
  return text.split(" ").map((word, i) => <Fragment key={i}>{i > 0 && " "}<span data-arrives={part}>{word}</span></Fragment>);
}
