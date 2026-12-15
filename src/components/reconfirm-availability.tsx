"use client";
import { Notification } from "@/components/v6/notification";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReconfirmAvailability({ kind, id, language = "en" }: { kind: "offer" | "search"; id: number; language?: "en" | "de" }) {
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
        title={offer ? de ? "Noch verfügbar?" : "Is your home still available?" : de ? "Suchst du noch?" : "Still looking?"}
        action={<button className="v6-link" type="button" disabled={busy} onClick={confirm}>
          {offer ? de ? "Verfügbarkeit bestätigen" : "Confirm availability" : de ? "Suche bestätigen" : "Confirm search"}
          {" "}<span aria-hidden="true">›</span>
        </button>}
      >
        {offer
          ? de ? "Bitte bestätige, dass dein Zuhause noch frei ist." : "Please confirm that your home is still available."
          : de ? "Bitte bestätige, dass du noch ein Zuhause suchst." : "Please confirm that you're still looking for a home."}
      </Notification>
      {errorMessage && <Notification tone="error">{errorMessage}</Notification>}
    </div>
  );
}
