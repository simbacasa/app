"use client";

import { Notification } from "@/components/v6/notification";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearPublishingDraft, readPublishingDraft } from "@/lib/membership-draft";

export function ReturnToPublishingDraft({ german, ownerId, paid, canResume, checkoutReturned }: {
  german: boolean; ownerId: string; paid: boolean; canResume: boolean; checkoutReturned: boolean;
}) {
  const router = useRouter();
  const [path, setPath] = useState<string | null>(null);
  const [status, setStatus] = useState<"publishing" | "failed" | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    const draft = readPublishingDraft(ownerId);
    setPath(draft?.path ?? null);
    if (!checkoutReturned || !draft?.pending) return;
    if (!paid) {
      const deadline = Date.now() + 60_000;
      const timer = window.setInterval(() => {
        if (Date.now() >= deadline) window.clearInterval(timer);
        else router.refresh();
      }, 3_000);
      return () => window.clearInterval(timer);
    }
    if (attempted.current) return;
    attempted.current = true;
    setStatus("publishing");
    const { endpoint, payload, key } = draft.pending;
    void fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: payload,
    }).then(async (response) => {
      const result = await response.json() as { id?: number };
      if (!response.ok || !Number.isSafeInteger(result.id) || !result.id) throw new Error("Unpublished");
      clearPublishingDraft();
      router.replace(endpoint === "/api/listings" ? `/listing/${result.id}` : `/requests/${result.id}`);
    }).catch(() => setStatus("failed"));
  }, [checkoutReturned, ownerId, paid, router]);

  return <>
    {status === "publishing" && <Notification>{german ? "Dein Beitrag wird veröffentlicht …" : "Publishing your post…"}</Notification>}
    {status === "failed" && <Notification tone="error">{german ? "Dein Entwurf ist gespeichert. Öffne ihn, um es erneut zu versuchen." : "Your draft is saved. Open it to try publishing again."}</Notification>}
    {path && canResume && status !== "publishing" && <Link href={path} className="btn btn-primary mt-4">
      {german ? "Zurück zu deinem Entwurf" : "Return to your draft"}
    </Link>}
  </>;
}
