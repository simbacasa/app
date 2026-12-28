"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AccountDraft, DraftRevision } from "@/lib/account-draft-types";
import type { PublishingKind } from "@/lib/publishing-types";

/** Choosing how to start a post isn't an edit, so it doesn't create a draft. */
function content(snapshot: string | undefined) {
  if (snapshot === undefined) return undefined;
  const { entryVisible: _entryVisible, ...values } = JSON.parse(snapshot);
  return JSON.stringify(values);
}

export function useAccountDraft(kind: PublishingKind | null, initial: AccountDraft | undefined, paused: boolean) {
  const router = useRouter();
  // My Posts may already be open behind the window. However it closes, the list has to show the change.
  const changed = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      if (changed.current) router.refresh();
    };
  }, [router]);
  const markChanged = useCallback(() => {
    changed.current = true;
    if (!open.current) router.refresh();
  }, [router]);

  const revision = useRef<DraftRevision | null>(null);
  const saved = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<string>();
  const [baseline, setBaseline] = useState<string>();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [failure, setFailure] = useState("");
  const failed = useRef<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const capture = useCallback((value: string) => {
    setBaseline(current => current ?? value);
    setSnapshot(value);
  }, []);

  const save = useCallback((value: string): Promise<DraftRevision> => {
    const operation = queue.current.catch(() => undefined).then(async () => {
      if (!kind) throw new Error("Open an editor before saving.");
      const record = revision.current ??= initial ?? { id: crypto.randomUUID(), version: 0 };
      if (record.version && saved.current === value) return record;
      setFailure("");
      setStatus("saving");
      try {
        const response = await fetch(`/api/publishing/drafts/${record.id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, version: record.version, snapshot: JSON.parse(value) }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        const next: DraftRevision = { id: body.id, version: body.version };
        revision.current = next;
        markChanged();
        const url = new URL(location.href);
        const editorPath = kind === "offer" ? "/new" : "/requests/new";
        if (url.pathname === editorPath && url.searchParams.get("draft") !== next.id) {
          url.searchParams.set("draft", next.id);
          history.replaceState(null, "", url);
        }
        saved.current = value;
        setBaseline(value);
        setStatus("saved");
        return next;
      } catch (error) {
        failed.current = value;
        setFailure(error instanceof Error ? error.message : "Couldn’t save. Try again.");
        setStatus("error");
        throw error;
      }
    });
    queue.current = operation;
    return operation;
  }, [initial, kind, markChanged]);

  const dirty = useMemo(() => snapshot !== undefined && snapshot !== baseline && content(snapshot) !== content(baseline), [baseline, snapshot]);
  useEffect(() => {
    if (!snapshot || !dirty || paused || status === "saving") return;
    // After a failed save, wait for the next edit before trying again.
    if (status === "error" && failed.current === snapshot) return;
    const timeout = setTimeout(() => { void save(snapshot).catch(() => undefined); }, 1400);
    return () => clearTimeout(timeout);
  }, [dirty, paused, save, snapshot, status]);

  async function discard() {
    await queue.current.catch(() => undefined);
    const record = revision.current ?? initial;
    if (!record?.version) return;
    const response = await fetch(`/api/publishing/drafts/${record.id}?version=${record.version}`, { method: "DELETE" });
    if (!response.ok) throw new Error((await response.json()).error);
    markChanged();
  }

  return { capture, snapshot, dirty, status, failure, save, discard };
}
