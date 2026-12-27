"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useKeepChecking } from "./use-keep-checking";

export function JoiningPaymentStatus({ de }: { de: boolean }) {
  const router = useRouter();
  const [checking, startChecking] = useTransition();
  useKeepChecking(true);
  return <div className="space-y-3 text-center">
    <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Diese Seite aktualisiert sich von selbst."
      : "We’re waiting for your payment to be confirmed. This page updates by itself."}</p>
    <button type="button" className="btn btn-secondary" disabled={checking} onClick={() => startChecking(() => router.refresh())}>
      {checking ? (de ? "Wird geprüft…" : "Checking…") : (de ? "Jetzt prüfen" : "Check now")}
    </button>
  </div>;
}
