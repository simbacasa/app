import { brush, drawDream, drawResident, drawZeds, ROOM_HEIGHT, ROOM_WIDTH, ROOMS, WHOS_HOME_SOURCES, type Room, type WhosHomeArt } from "./whos-home-rooms";

/** The little street below the globe: the lion sleeps, wakes when the street is tapped and knocks on the doors people choose. */
const ZOOM = 2, GROUND = 80, PATH = 104;
export const STREET_HEIGHT = 112;
const P = "#164b4b", GOLD = "#f3c269";

type House = { wall: string; shade: string; roof: string; door: string; top: "gable" | "flat" | "step"; tall: number };
export const HOUSES: House[] = [
  { wall: "#f4e3ba", shade: "#d7b979", roof: "#d59b45", door: "#5e8a86", top: "gable", tall: 47 },
  { wall: "#cf9683", shade: "#ae7566", roof: "#8c6a5c", door: "#f0ddb8", top: "flat", tall: 58 },
  { wall: "#a9c6bd", shade: "#7fa79a", roof: "#5e7f7b", door: "#b8604a", top: "step", tall: 51 },
  { wall: "#e3bd7c", shade: "#c0975a", roof: "#b56f4c", door: "#8c4a3c", top: "gable", tall: 42 },
];
/** The same shuffle for everyone, decided by a number. */
function shuffled(rooms: Room[], seed: number) {
  const deck = [...rooms];
  let n = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  for (let i = deck.length - 1; i > 0; i--) {
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0; n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0; n = (n ^ (n >>> 15)) >>> 0;
    const k = n % (i + 1);
    [deck[i], deck[k]] = [deck[k], deck[i]];
  }
  return deck;
}
/**
 * All rooms are dealt out like cards, four a day, and shuffled again once every one has been seen.
 * The two halves of the pack are shuffled on their own, so no room comes twice in a day or two days running.
 */
export function roomBehind(house: number, date: Date): Room {
  const card = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5 * HOUSES.length + house;
  const half = Math.floor(ROOMS.length / 2), deal = Math.floor(card / ROOMS.length), place = card % ROOMS.length;
  return place < half ? shuffled(ROOMS.slice(0, half), deal * 2)[place] : shuffled(ROOMS.slice(half), deal * 2 + 1)[place - half];
}

/** Four houses fit on every phone from 320 pixels. All numbers are drawn pixels. */
export function streetLayout(screenWidth: number) {
  const width = Math.ceil(screenWidth / ZOOM);
  const house = Math.max(38, Math.min(50, Math.floor((width - 6) / HOUSES.length)));
  const left = Math.floor((width - house * HOUSES.length) / 2);
  return { width, house, left, door: (i: number) => left + i * house + Math.floor(house / 2) - 14 };
}

type Parts = {
  strip: HTMLElement; street: HTMLCanvasElement; doors: HTMLElement[];
  view: HTMLElement; inside: HTMLCanvasElement;
};
type Changes = {
  /** The sleeping lion dreams of being woken. The words belong in the cloud above its head. */
  dream: (dreaming: boolean) => void;
  /** The lion stands up and the doors can be chosen. */
  awake: () => void;
  /** A room opens. `from` is the place it grows out of, in screen pixels on the strip. */
  enter: (room: Room, from: { x: number; y: number }) => void;
  everyoneHome: () => void;
};

export function startWhosHome({ strip, street, doors, view, inside }: Parts, changes: Changes) {
  const s = street.getContext("2d"), c = inside.getContext("2d");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let art: WhosHomeArt | undefined, layout = streetLayout(strip.clientWidth), request = 0, last = 0, clock = 0, seen = false, stopped = false;
  let awake = false, wanted = false, busy = false, turn = 0, open = -1, knock = -1, knockAt = 0, startled = -99, inView = -1, dreaming = false;
  let room: Room | null = null, roomAt = 0, tappedAt = -99;
  const visited = new Set<number>();
  const cat = { x: 0, y: PATH, pose: "sleep" as Parameters<typeof drawResident>[4], right: false, door: 0, through: 0 };

  function measure() {
    layout = streetLayout(strip.clientWidth);
    const { width, house, left } = layout;
    street.width = width; street.height = STREET_HEIGHT; street.style.width = `${width * ZOOM}px`;
    doors.forEach((door, i) => Object.assign(door.style, { left: `${(left + i * house) * ZOOM}px`, width: `${house * ZOOM}px` }));
    // While the lion is at a door it stays at that door.
    if (!busy) cat.x = Math.floor(width / 2) - 20;
    else if (cat.through) cat.x = layout.door(cat.door) + (cat.through > 0 ? 12 : -40);
    measureRoom(); paint();
  }
  function measureRoom() {
    if (!view.clientWidth) return;
    inside.width = Math.min(ROOM_WIDTH, Math.ceil(view.clientWidth / ZOOM)); inside.height = ROOM_HEIGHT;
    inside.style.width = `${inside.width * ZOOM}px`;
  }

  function drawHouse(i: number) {
    if (!s) return;
    const h = HOUSES[i], r = brush(s), w = layout.house, x = layout.left + i * w, top = GROUND - h.tall, lit = visited.has(i) || open === i;
    const pane = (px: number, py: number, pw: number, ph: number) => {
      r(px - 1, py - 1, pw + 2, ph + 2, P); r(px, py, pw, ph, lit ? GOLD : "#587a72"); r(px, py, pw, 2, lit ? "#f7e5b3" : "#72968d");
      r(px + (pw >> 1), py, 1, ph, P); r(px, py + (ph >> 1), pw, 1, P); r(px - 2, py + ph + 1, pw + 4, 1, "#b99c82");
    };
    r(x, top, w, h.tall, P); r(x + 1, top, w - 2, h.tall, h.wall); r(x + 1, GROUND - 4, w - 2, 4, h.shade);
    if (h.top === "gable") {
      for (let k = 0, n = Math.ceil(w / 6); k < n; k++) {
        const half = Math.min(w / 2, 3 + k * 3), y = top - (n - k) * 2;
        r(x + w / 2 - half, y, half * 2, 2, P);
        if (k) r(x + w / 2 - half + 2, y, half * 2 - 4, 2, k % 3 === 2 ? h.shade : h.roof);
      }
      r(x + w - 12, top - 14, 6, 9, P); r(x + w - 11, top - 13, 4, 8, h.shade);
    }
    if (h.top === "step") {
      for (let k = 0; k < 4; k++) {
        const half = 5 + k * 5, y = top - 16 + k * 4;
        r(x + w / 2 - half, y, half * 2, 4, P); r(x + w / 2 - half + 1, y + 1, half * 2 - 2, 4, h.wall);
      }
      r(x, top, w / 2 - 20, 1, P); r(x + w / 2 + 20, top, Math.ceil(w / 2) - 20, 1, P);
      pane(x + w / 2 - 3, top - 7, 6, 6);
    }
    if (h.top === "flat") { r(x, top - 3, w, 4, P); r(x + 1, top - 2, w - 2, 2, h.roof); r(x + 5, top - 9, 7, 6, P); r(x + 6, top - 8, 5, 5, h.shade); }
    for (let y = top + 6; y < GROUND - 34; y += 16) { pane(x + 6, y, 8, 9); pane(x + w - 14, y, 8, 9); }

    const door = layout.door(i);
    pane(door + 18, GROUND - 24, 10, 11);
    // A flower box, so the street looks lived in.
    r(door + 16, GROUND - 12, 14, 3, "#9b6648");
    for (let k = 0; k < 4; k++) r(door + 17 + k * 3, GROUND - 14 - k % 2, 2, 2, ["#6e9668", "#c9705f", "#85a677", GOLD][(k + i) % 4]);
    // The door from the house in our other scenes, 12 wide and 25 high.
    const beat = knock === i ? Math.floor((clock - knockAt) * 9) % 3 : -1, shake = beat === 0 ? 1 : 0;
    r(door, GROUND - 25, 12, 25, P);
    if (open === i) {
      r(door + 2, GROUND - 23, 8, 21, GOLD); r(door + 3, GROUND - 21, 6, 19, "#f7e5b3");
      r(door - 3, GROUND + 1, 18, 2, "#f7e5b3"); r(door - 6, GROUND + 3, 24, 2, "#f1dfab");
    } else {
      r(door + 2 + shake, GROUND - 23, 8, 21, h.door); r(door + 3 + shake, GROUND - 21, 6, 6, lit ? GOLD : "#587a72");
      r(door + 8 + shake, GROUND - 11, 1, 2, "#f3d37c");
    }
    r(door - 2, GROUND - 2, 16, 2, "#b99c82");
    if (beat === 0 || beat === 1) { r(door + 4, GROUND - 32 - beat, 1, 4, P); r(door - 1, GROUND - 30 - beat, 1, 3, P); r(door + 9, GROUND - 30 - beat, 1, 3, P); }
  }

  function paint() {
    if (!s || !art) return;
    const r = brush(s), { width, house, left } = layout, back = art.street;
    s.imageSmoothingEnabled = false; s.clearRect(0, 0, width, STREET_HEIGHT);
    // On wide screens the homes from the globe's cities go on to both sides. Cut between two houses, so none is sliced in half.
    if (left > 12) {
      const until = 258, start = 309, right = left + house * HOUSES.length + 4, top = GROUND - 64;
      s.globalAlpha = .75;
      s.drawImage(back, 0, 0, until, 90, left - 4 - until, top, until, 90);
      for (let x = left - 4 - until - back.width; x > -back.width; x -= back.width) s.drawImage(back, x, top);
      s.drawImage(back, start, 0, back.width - start, 90, right, top, back.width - start, 90);
      for (let x = right + back.width - start; x < width; x += back.width) s.drawImage(back, x, top);
      s.globalAlpha = 1;
    }
    r(0, GROUND, width, STREET_HEIGHT, "#d9d4b8"); r(0, GROUND, width, 2, "#b9a98c");
    for (let x = width / 2 % 43 - 43; x < width; x += 43) { r(x + 10, 90, 10, 1, "#c0b595"); r(x + 27, 108, 6, 1, "#efe8cf"); }
    HOUSES.forEach((_, i) => drawHouse(i));
    if (!room) {
      s.save();
      // While the lion goes in, everything past the doorway stays hidden.
      if (cat.through) {
        const door = layout.door(cat.door);
        s.beginPath();
        if (cat.through > 0) s.rect(0, 0, door + 10, STREET_HEIGHT); else s.rect(door + 2, 0, width, STREET_HEIGHT);
        s.clip();
      }
      const since = clock - startled, hop = since < .35 ? Math.round(Math.sin(since / .35 * Math.PI) * 6) : 0;
      drawResident(s, art, cat.x, cat.y, cat.pose, cat.right, calm.matches ? 0 : clock, hop);
      s.restore();
      if (cat.pose === "sleep") {
        const dream = dreamt();
        if (dream >= 0) drawDream(s, cat.x + 6, cat.y - 15, calm.matches ? 9 : dream);
        else drawZeds(s, cat.x - 4, cat.y - 20, calm.matches ? 1.2 : clock);
      }
    }
    if (room && c) {
      c.setTransform(1, 0, 0, 1, -Math.floor((ROOM_WIDTH - inside.width) / 2), 0);
      c.imageSmoothingEnabled = false;
      room.draw(c, art, calm.matches ? 8 : clock - roomAt, clock - tappedAt);
    }
  }

  /* Movement. Each new wish takes over from the one before. */
  const wait = (seconds: number) => new Promise<void>(done => setTimeout(done, calm.matches ? 0 : seconds * 1000));
  function walk(x: number, y: number, id: number, speed: number) {
    return new Promise<void>(done => {
      if (calm.matches) { cat.x = x; cat.y = y; done(); return; }
      const x0 = cat.x, y0 = cat.y, time = Math.max(.15, Math.hypot(x - x0, y - y0) / speed), start = performance.now();
      cat.pose = "walk";
      if (Math.abs(x - x0) > 2) cat.right = x > x0;
      function step(now: number) {
        if (id !== turn) { done(); return; }
        const p = Math.max(0, Math.min(1, (now - start) / 1000 / time));
        cat.x = x0 + (x - x0) * p; cat.y = y0 + (y - y0) * p;
        if (p < 1) requestAnimationFrame(step); else done();
      }
      requestAnimationFrame(step);
    });
  }
  async function wake() {
    // Tapped before the pictures arrived: it wakes up as soon as they do.
    if (!art) { wanted = true; return; }
    if (awake) return;
    awake = true; dreaming = false; startled = clock; cat.pose = "stand";
    const id = ++turn;
    changes.awake();
    await wait(.7);
    if (id === turn) cat.pose = "sit";
  }
  async function visit(i: number) {
    if (!awake || busy) return;
    busy = true;
    const id = ++turn, right = i >= HOUSES.length / 2, door = layout.door(i), beside = right ? door - 38 : door + 10;
    const steps = [
      () => walk(beside, cat.y, id, 90),
      () => { cat.right = right; return walk(beside, GROUND + 3, id, 60); },
      () => { cat.right = right; cat.pose = "stand"; knock = i; knockAt = clock; return wait(.75); },
      () => { knock = -1; open = i; return wait(.3); },
      () => { cat.door = i; cat.through = right ? 1 : -1; return walk(right ? door + 12 : door - 40, GROUND + 3, id, 90); },
    ];
    for (const step of steps) { await step(); if (id !== turn) return; }
    room = roomBehind(i, new Date());
    roomAt = clock; tappedAt = -99; visited.add(i);
    changes.enter(room, { x: (layout.door(i) + 6) * ZOOM, y: (GROUND - 12) * ZOOM });
  }
  async function leave() {
    if (!room) return;
    const id = ++turn, door = layout.door(cat.door);
    room = null;
    if (visited.size === HOUSES.length) changes.everyoneHome();
    await walk(cat.through > 0 ? door - 38 : door + 10, GROUND + 3, id, 90);
    if (id !== turn) return;
    cat.through = 0; open = -1; busy = false;
    await walk(cat.x, PATH, id, 60);
    if (id !== turn) return;
    cat.pose = "stand";
    await wait(.3);
    if (id === turn) cat.pose = "sit";
  }

  /** How long the lion has been dreaming, or -1. It starts half a second after the whole street is in view, for six seconds, and comes back after four. */
  function dreamt() {
    const since = clock - inView - .5, now = since % 10;
    return art && !awake && inView >= 0 && since >= 0 && now < 6 ? now : -1;
  }
  // Only draws while the street is on the screen.
  function frame(now: number) {
    request = 0;
    if (!seen) return;
    clock += Math.min(.05, (now - last) / 1000); last = now;
    // The words come just after the cloud and leave just before it.
    const dream = dreamt(), words = dream >= (calm.matches ? 0 : .7) && dream < 5.85;
    if (words !== dreaming) { dreaming = words; changes.dream(words); }
    paint();
    request = requestAnimationFrame(frame);
  }
  const size = new ResizeObserver(measure);
  const sight = new IntersectionObserver(entries => {
    seen = entries[entries.length - 1].isIntersecting;
    if (seen) load();
    if (seen && !request) { last = performance.now(); request = requestAnimationFrame(frame); }
  }, { rootMargin: "200px" });
  const whole = new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting ? clock : -1; }, { threshold: .95 });
  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    const names = Object.keys(WHOS_HOME_SOURCES) as (keyof WhosHomeArt)[];
    const images = await Promise.all(names.map(async name => {
      const image = new Image();
      image.src = WHOS_HOME_SOURCES[name];
      await image.decode();
      return [name, image] as const;
    })).catch(() => null);
    // Without its pictures the street simply stays empty.
    if (!images || stopped) return;
    art = Object.fromEntries(images) as WhosHomeArt;
    measure();
    if (wanted) wake();
  }
  size.observe(strip); sight.observe(strip); whole.observe(strip);

  return {
    wake, visit, leave, measureRoom,
    tap: () => { tappedAt = clock; },
    stop() { stopped = true; turn++; cancelAnimationFrame(request); seen = false; size.disconnect(); sight.disconnect(); whole.disconnect(); },
  };
}
