"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldWarning } from "@/components/v6/field-warning";
import type { TelegramSignUp } from "@/lib/telegram-sign-ups";
import { RetroDialog } from "./v6/retro-dialog";

type Row = Omit<TelegramSignUp, "createdAt"> & { joined: string };

export function HqTelegramSignUps({ users, canWrite }: { users: Row[]; canWrite: boolean }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [selected, setSelected] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refresh = () => startRefresh(() => router.refresh());

  async function remove(user: Row) {
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin/members", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-telegram-sign-up", target: user.id }),
      });
      const body = await result.json().catch(() => null);
      if (!result.ok) throw new Error(body?.error || "The account could not be deleted.");
      setSelected(null);
      setNotice(`${user.name ?? "The account"} was deleted and can sign up again.${body?.stillQueued
        ? " Some Telegram posts or files are still waiting to be removed. The daily job will try again." : ""}${body?.removeFromGroupByHand
        ? " They may still be in the Telegram group. Please check, and remove them there by hand." : ""}`);
      refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "The account could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn btn-secondary" disabled={refreshing} onClick={() => { setNotice(""); refresh(); }}>
        {refreshing ? "Refreshing…" : "Refresh list"}
      </button>
      <span className="text-sm text-ink-soft">{users.length} {users.length === 1 ? "account" : "accounts"}</span>
    </div>
    <p role="status" className={notice ? "border border-petrol bg-paper p-3 text-sm" : "sr-only"}>{notice}</p>
    <ul className="divide-y divide-petrol/20 border border-petrol bg-paper">
      {users.map(user => <li key={user.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
        <div className="min-w-0 flex-1 basis-48">
          <p className="break-words font-medium">{user.name ?? "No name"}</p>
          <p className="break-words text-ink-soft">{[user.contact, user.status, `Signed up ${user.joined}`].filter(Boolean).join(" · ")}</p>
          <p className="text-ink-soft">{user.homes} {user.homes === 1 ? "home" : "homes"} · {user.searches} {user.searches === 1 ? "search" : "searches"}</p>
        </div>
        {canWrite && <button type="button" className="btn btn-danger" aria-label={`Delete ${user.name ?? "this account"}`}
          onClick={() => { setError(""); setNotice(""); setSelected(user); }}>Delete</button>}
      </li>)}
      {users.length === 0 && <li className="p-3 text-sm">Nobody has signed up yet.</li>}
    </ul>
    {selected && <RetroDialog title={`Delete ${selected.name ?? "this account"}?`} onClose={() => setSelected(null)} busy={busy} lockScroll>
      <div className="space-y-3">
        <p>This permanently deletes their account, application, ID check, homes, searches and Telegram group posts. Any test membership ends and they are signed out everywhere.</p>
        <p>They can then sign up again from the start.</p>
        {error && <FieldWarning>{error}</FieldWarning>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setSelected(null)}>Cancel</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => remove(selected)}>{busy ? "Deleting…" : "Delete account"}</button>
        </div>
      </div>
    </RetroDialog>}
  </>;
}
