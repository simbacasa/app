"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WindowTitleBar } from "./window-title-bar";
import { TelevisionPattern } from "./television-pattern";
import { CompletionBody } from "./completion-banner";

export const applicationSavedKey = "simbacasa:onboarding-submitted";

export function ApplicationTransmission({ previewPlay = false }: { previewPlay?: boolean }) {
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    try {
      const savedAt = Number(sessionStorage.getItem(applicationSavedKey));
      sessionStorage.removeItem(applicationSavedKey);
      if (savedAt > 0 && Date.now() - savedAt < 15_000) setFresh(true);
    } catch { /* The confirmation is available as a still frame. */ }
  }, []);

  return (
    <section className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-label="Application submitted">
      <WindowTitleBar label="SimbaCasa" />
      <TelevisionPattern message="TRANSMISSION" code="RECEIVED" received play={fresh || previewPlay} />
      <CompletionBody headline="Over to us!" actions={<>
        <Link href="/" className="btn btn-primary">Back home</Link>
        <Link href="/privacy#id-photos" className="v6-link inline-flex min-h-11 items-center text-sm">How we handle your ID photos</Link>
      </>}>
        <p>Your application has reached us. We&apos;ll be in touch once we&apos;ve reviewed it.</p>
        <p role="status">Awaiting review. We&apos;ll send you an update on Telegram.</p>
        <p className="text-sm italic">Stay tuned...</p>
      </CompletionBody>
    </section>
  );
}
