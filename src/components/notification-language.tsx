"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NotificationLanguage({ language, german }: { language: "en" | "de" | null; german: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState(language ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  return <div className="mt-3">
    <form className="flex flex-wrap items-end gap-2" onSubmit={async event => {
      event.preventDefault();
      if (selected !== "en" && selected !== "de") return;
      setState("saving");
      try {
        const result = await fetch("/api/language", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ language: selected }),
        });
        setState(result.ok ? "saved" : "error");
        if (result.ok) router.refresh();
      } catch {
        setState("error");
      }
    }}>
      <label className="min-w-0">
        <span className="label">{german ? "Sprache für Telegram-Mitteilungen" : "Telegram notification language"}</span>
        <select className="field" value={selected} onChange={event => { setSelected(event.target.value); setState("idle"); }}>
          <option value="" disabled>{german ? "Telegram-Sprache oder Englisch" : "Telegram language or English"}</option>
          <option value="en" lang="en">English</option>
          <option value="de" lang="de">Deutsch</option>
        </select>
      </label>
      <button className="btn btn-secondary" disabled={!selected || state === "saving"}>{german ? "Speichern" : "Save"}</button>
    </form>
    <p role="status" className="text-sm">{state === "saved" ? (german ? "Gespeichert." : "Saved.")
      : state === "error" ? (german ? "Speichern fehlgeschlagen." : "Could not save your preference.") : ""}</p>
  </div>;
}
