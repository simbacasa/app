"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  saved: ReadonlySet<string>; own: ReadonlySet<string>; away: ReadonlySet<string>; list: boolean;
  set: (post: string, saved: boolean) => Promise<void>;
};

const Saved = createContext<State | null>(null);
const none: string[] = [];

/**
 * Cards inside get a floppy disk to save them. `own` posts don't, and an `away` post can't be put back once it is off the list.
 * On the saved `list` itself every card is saved, so it shows no disks.
 * Without `saved` the list couldn't be read, so nothing can be saved and the page works as usual.
 */
export function SavedPosts({ saved, own = none, away = none, list = false, children }: {
  saved: string[] | undefined; own?: string[]; away?: string[]; list?: boolean; children: ReactNode;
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

  const value = useMemo(() => saved ? { saved: new Set(saved), own: new Set(own), away: new Set(away), list, set } : null, [saved, own, away, list, set]);
  return <Saved value={value}>
    {children}
    {toast && createPortal(<div role={toast.error ? "alert" : "status"} className={styles.toast}>
      <span>{toast.text}</span>
      {toast.list && <Link href={savedPostsHref} onClick={() => setToast(null)}>See your list</Link>}
      {toast.undo && <button type="button" onClick={() => void set(toast.undo!, true)}>Undo</button>}
    </div>, [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body)}
  </Saved>;
}

/** Only the disk, always beside a name. As a normal button with the word where it stands alone. Shows nothing where posts can't be saved. */
export function SaveButton({ post, button = false }: { post: string; button?: boolean }) {
  const state = useContext(Saved);
  useChanges();
  const [pop, setPop] = useState(false);
  if (!state || state.list || state.own.has(post)) return null;
  const saved = isSaved(post, state.saved.has(post));
  return <button type="button" aria-pressed={saved}
    aria-label={button ? undefined : `${saved ? "Saved" : "Save"}: this ${post.startsWith("offer") ? "home" : "search"}`}
    title={button ? undefined : saved ? "Saved" : "Save"}
    data-pop={pop && saved || undefined}
    className={button ? `${styles.button} btn btn-secondary min-h-11` : styles.disk}
    onClick={() => { setPop(!saved); void state.set(post, !saved); }}>
    <FloppyDisk saved={saved} kind={post.startsWith("offer") ? "offer" : "search"} />{button && <span>{saved ? "Saved" : "Save"}</span>}
  </button>;
}

/** Keeps the disk on the first line of a title, also when the title needs more lines. The text size belongs on this box. */
export function BesideTitle({ button, className = "", children, ...props }: { button: ReactNode; children: ReactNode } & ComponentProps<"div">) {
  return <div {...props} className={`${styles.besideTitle} ${className}`}>{children}{button && <span>{button}</span>}</div>;
}

const body = ["##########.", "#hmmm#mhb##", "#bmmm#mbbb#", "#bmmmmmbbb#", "#bbbbbbbbb#", "#bbbbbbbbb#"];
const disks = {
  empty: { rows: [...body, "#bpppppppb#", "#bp#####pb#", "#bpppppppb#", "#bp###pppb#", "###########"], b: "#7fb3ae", h: "#b9dcd5" },
  // All golden with a bold tick, because there is no word beside it.
  saved: { rows: [...body.slice(0, 4), "#bbbbbbb#b#", "#bbbbbb##b#", "#b#bb##bbb#", "#b####bbbb#", "#bb##bbbbb#", "#bbbbbbbbb#", "###########"], b: "#ffb528", h: "#f4dfa1" },
};

// Deeper shades of the two post colours, so the small disk stands out: blue for homes, brick red for home seekers.
const kinds = { offer: { b: "#3f7fa0", h: "#8fbdd2" }, search: { b: "#b5573c", h: "#dc9a80" } };

/** 22 pixels, no bigger than the icons beside it. Teal where it stands for both kinds of post. */
export function FloppyDisk({ saved, kind, className }: { saved: boolean; kind?: keyof typeof kinds; className?: string }) {
  const { rows, b, h } = { ...disks[saved ? "saved" : "empty"], ...(!saved && kind && kinds[kind]) };
  return <svg aria-hidden="true" className={className} width="22" height="22" viewBox="0 0 11 11" shapeRendering="crispEdges">
    {Object.entries({ "#": "#005253", b, h, m: "#f2ead9", p: "#fffcf6" }).map(([pixel, fill]) => <path key={pixel} fill={fill}
      d={rows.flatMap((row, y) => [...row].map((at, x) => at === pixel ? `M${x} ${y}h1v1h-1z` : "")).join("")} />)}
  </svg>;
}

/** The number follows the disks on the page. */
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
  sections: { id: string; title: string; posts: { post: string; card: ReactNode }[] }[]; empty: ReactNode;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const list = useRef<HTMLDivElement>(null);
  useChanges();
  const loaded = new Set(sections.flatMap(({ posts }) => posts.map(({ post }) => post)));
  const missing = [...changes].filter(([post, saved]) => saved && !loaded.has(post)).map(([post]) => post).join();
  const shown = sections.map(({ posts, ...section }) => ({ ...section, posts: posts.filter(({ post }) => isSaved(post, true)) }))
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

  // Coming from Home Seekers, the saved home seekers are up first. The address keeps the choice for the way back from a post.
  const wanted = params.get("list") ?? params.get("from");
  const open = shown.find(({ id }) => id === wanted) ?? shown[0];
  const choose = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("list", id);
    window.history.replaceState(null, "", `?${next}`);
  };

  return <div ref={list} tabIndex={-1} className="outline-none">
    {!open ? empty : <>
      <p className="mt-3 text-sm text-ink-muted">Only you can see this list.</p>
      {shown.length > 1 && <div role="group" aria-label="What you saved" className={styles.kinds}>
        {shown.map(({ id, title, posts }) => <button key={id} type="button" aria-pressed={id === open.id} onClick={() => choose(id)}>
          {title} {posts.length}
        </button>)}
      </div>}
      <section key={open.id} className="mt-3">
        <h2 className={shown.length > 1 ? "sr-only" : "v6-h2 text-petrol"}>{open.title}</h2>
        <div className="mt-2 grid gap-4 pt-1 md:grid-cols-3 md:gap-x-6 md:gap-y-6">
          {open.posts.map(({ post, card }) => <div key={post} className="flex min-w-0 flex-col">{card}</div>)}
        </div>
      </section>
    </>}
  </div>;
}

/** For a post that is offline, so it can't be opened to take it off there. */
export function TakeOffList({ post }: { post: string }) {
  const state = useContext(Saved);
  return <button type="button" className="btn btn-secondary min-h-11" onClick={() => void state?.set(post, false)}>Take off list</button>;
}

/** What is left of a post that was deleted. */
export function RemovedPost({ post, offer }: { post: string; offer: boolean }) {
  const state = useContext(Saved);
  return <div className={styles.removed}>
    <p>{offer ? "This home was removed." : "This search was removed."}</p>
    <button type="button" className="btn btn-secondary min-h-11" onClick={() => void state?.set(post, false)}>Clear</button>
  </div>;
}
