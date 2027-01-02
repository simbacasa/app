"use client";
import { Notification } from "@/components/v6/notification";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReconfirmAvailability({ kind, id, language = "en", paused = false }: { kind: "offer" | "search"; id: number; language?: "en" | "de"; paused?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const de = language === "de";
  const offer = kind === "offer";
  async function confirm() {
    setBusy(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/availability/confirm", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, kind }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Couldn’t confirm right now.");
      }
      setConfirmed(true);
      router.refresh();
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Couldn’t confirm right now."); }
    finally { setBusy(false); }
  }
  if (confirmed) return null;
  return (
    <div className="mt-3 space-y-2">
      <Notification tone="action" announce="off"
        title={offer ? de ? "Noch verfügbar?" : "Is your home still available?" : de ? "Suchst du noch?" : "Still looking for a home?"}
        action={<button className="v6-link action-text" type="button" disabled={busy} onClick={confirm}>
          {paused ? de ? "Prüfen und wieder veröffentlichen" : "Review and reactivate"
            : offer ? de ? "Ja, noch verfügbar" : "Yes, still available" : de ? "Ja, ich suche noch" : "Yes, I’m still looking"}
          {" "}<span aria-hidden="true">›</span>
        </button>}
      >
        {paused ? de ? "Dein Beitrag ist ausgeblendet, weil er nicht bestätigt wurde." : "This post is hidden because it wasn’t reconfirmed." : offer
          ? de ? "Bitte bestätige, dass dein Zuhause noch frei ist." : "Just checking in. Is your home still available for the dates you posted?"
          : de ? "Bitte bestätige, dass du noch ein Zuhause suchst." : "Please confirm that you're still looking for a home."}
      </Notification>
      {errorMessage && <Notification tone="error">{errorMessage}</Notification>}
    </div>
  );
}
