"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { savedPostsHref } from "@/lib/saved-post-key";
import styles from "./saved-posts.module.css";

/**
 * What the member changed since this tab opened. Going back shows a page as it was
 * loaded, so without this a post saved a moment ago would look unsaved there.
 */
const changes = new Map<string, boolean>();
const listeners = new Set<() => void>();
let version = 0;

function change(post: string, saved: boolean | undefined) {
  if (saved === undefined) changes.delete(post);
  else changes.set(post, saved);
  version += 1;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const useChanges = () => useSyncExternalStore(subscribe, () => version, () => 0);

const isSaved = (post: string, loaded: boolean) => changes.get(post) ?? loaded;

type Toast = { text: string; error?: boolean; undo?: string; list?: boolean };
type State = {
  saved: ReadonlySet<string>; own: ReadonlySet<string>; away: ReadonlySet<string>;
  set: (post: string, saved: boolean) => Promise<void>;
};

const Saved = createContext<State | null>(null);
const none: string[] = [];

/**
 * Cards inside get a ribbon. `own` posts don't, and an `away` post can't be put back once it is off the list.
 * Without `saved` the list couldn't be read, so there are no ribbons and the page works as usual.
 */
export function SavedPosts({ saved, own = none, away = none, children }: {
  saved: string[] | undefined; own?: string[]; away?: string[]; children: ReactNode;
}) {
  const [toast, setToast] = useState<Toast | null>(null);
  const busy = useRef(new Set<string>());

  const set = useCallback(async (post: string, on: boolean) => {
    if (busy.current.has(post)) return;
    busy.current.add(post);
    const before = changes.get(post);
    change(post, on);
    setToast(on ? { text: "Saved. Only you can see it.", list: true }
      : { text: "Taken off your list.", undo: away.includes(post) || post.startsWith("removed-") ? undefined : post });
    try {
      const response = await fetch("/api/saved-posts", {
        method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ post, saved: on }),
      });
      if (!response.ok) {
        const answer = await response.json().catch(() => null) as { error?: string } | null;
        change(post, before);
        setToast({ text: answer?.error ?? "Couldn’t change your list. Please try again.", error: true });
      }
    } catch {
      change(post, before);
      setToast({ text: "Couldn’t change your list. Please try again.", error: true });
    } finally {
      busy.current.delete(post);
    }
  }, [away]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => saved ? { saved: new Set(saved), own: new Set(own), away: new Set(away), set } : null, [saved, own, away, set]);
  return <Saved value={value}>
    {children}
    {toast && createPortal(<div role={toast.error ? "alert" : "status"} className={styles.toast}>
      <span>{toast.text}</span>
      {toast.list && <Link href={savedPostsHref} onClick={() => setToast(null)}>See your list</Link>}
      {toast.undo && <button type="button" onClick={() => void set(toast.undo!, true)}>Undo</button>}
    </div>, document.body)}
  </Saved>;
}

/** On a card, or as a normal button on the post itself. Shows nothing where posts can't be saved. */
export function SaveButton({ post, labelled = false }: { post: string; labelled?: boolean }) {
  const state = useContext(Saved);
  useChanges();
  const [pop, setPop] = useState(false);
  if (!state || state.own.has(post)) return null;
  const saved = isSaved(post, state.saved.has(post));
  return <button type="button" aria-pressed={saved} aria-label={labelled ? undefined : `${saved ? "Saved" : "Save"}: this ${post.startsWith("offer") ? "home" : "search"}`}
    data-saved={saved} data-pop={pop && saved || undefined}
    className={labelled ? `${styles.labelled} btn btn-secondary min-h-11` : styles.ribbon}
    onClick={() => { setPop(!saved); void state.set(post, !saved); }}>
    <Ribbon saved={saved} height={labelled ? 24 : 32} /><span>{saved ? "Saved" : "Save"}</span>
  </button>;
}

const rows = [
  "############", "#llllllllld#", ...Array<string>(9).fill("#laaaaaaaad#"),
  "#laaa##aaad#", "#laa#..#aad#", "#la#....#ad#", "#d#......#d#", "##........##",
];
const outline = "#005253";
const colours = {
  saved: { "#": outline, l: "#f4dfa1", a: "#ffb528", d: "#d9922a" },
  empty: { "#": outline, l: "#ffffff", a: "#fffcf6", d: "#eadfca" },
};
const shape = (pixel: string) => rows.flatMap((row, y) => [...row].map((at, x) => at === pixel ? `M${x} ${y}h1v1h-1z` : "")).join("");
const shapes = (["#", "l", "a", "d"] as const).map(pixel => [pixel, shape(pixel)] as const);

export function Ribbon({ saved, height = 32 }: { saved: boolean; height?: number }) {
  return <svg aria-hidden="true" width={height * 0.75} height={height} viewBox="0 0 12 16" shapeRendering="crispEdges">
    {shapes.map(([pixel, d]) => <path key={pixel} d={d} fill={colours[saved ? "saved" : "empty"][pixel]} />)}
  </svg>;
}

/** The number follows the ribbons on the page. */
export function SavedCount() {
  const state = useContext(Saved);
  useChanges();
  if (!state) return null;
  const posts = new Set(state.saved);
  for (const [post, saved] of changes) if (saved) posts.add(post); else posts.delete(post);
  return posts.size > 0 && <> {posts.size}</>;
}

/** The list itself. A post that comes off it goes at once, so nobody has to reload. */
export function SavedList({ sections, empty }: {
  sections: { title: string; posts: { post: string; card: ReactNode }[] }[]; empty: ReactNode;
}) {
  const router = useRouter();
  const list = useRef<HTMLDivElement>(null);
  useChanges();
  const loaded = new Set(sections.flatMap(({ posts }) => posts.map(({ post }) => post)));
  const missing = [...changes].filter(([post, saved]) => saved && !loaded.has(post)).map(([post]) => post).join();
  const shown = sections.map(({ title, posts }) => ({ title, posts: posts.filter(({ post }) => isSaved(post, true)) }))
    .filter(({ posts }) => posts.length > 0);
  const count = shown.reduce((sum, { posts }) => sum + posts.length, 0);
  const previous = useRef(count);

  // Saved on another page and then back to this one: fetch the card.
  useEffect(() => { if (missing) router.refresh(); }, [missing, router]);
  // The button that was pressed is gone, so keep keyboards and screen readers in the list.
  useEffect(() => {
    if (count < previous.current) list.current?.focus({ preventScroll: true });
    previous.current = count;
  }, [count]);

  return <div ref={list} tabIndex={-1} className="outline-none">
    {count === 0 ? empty : <>
      <p className="mt-3 text-sm text-ink-muted">Only you can see this list.</p>
      {shown.map(({ title, posts }) => <section key={title} className="mt-3 first-of-type:mt-2 [&+section]:mt-8">
        <h2 className="v6-h2 text-petrol">{title}</h2>
        <div className="mt-2 grid gap-4 pt-1 md:grid-cols-3 md:gap-x-6 md:gap-y-6">
          {posts.map(({ post, card }) => <div key={post} className="flex min-w-0 flex-col">{card}</div>)}
        </div>
      </section>)}
    </>}
  </div>;
}

/** What is left of a post that was deleted. */
export function RemovedPost({ post, offer }: { post: string; offer: boolean }) {
  const state = useContext(Saved);
  return <div className={styles.removed}>
    <p>{offer ? "This home was removed." : "This search was removed."}</p>
    <button type="button" className="btn btn-secondary min-h-11" onClick={() => void state?.set(post, false)}>Clear</button>
  </div>;
}
