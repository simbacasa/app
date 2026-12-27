"use client";

import "./globals.css";
import { useEffect } from "react";
import { TelevisionInterruption } from "@/components/v6/television-interruption";
import { reportBrowserError } from "@/lib/browser-reports";

/** When the header or footer itself fails. It replaces the whole page, so it needs its own document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    if (navigator.onLine && !(error instanceof Error && "digest" in error)) reportBrowserError(error);
  }, [error]);
  return (
    <html lang="en">
      <body>
        <title>SimbaCasa</title>
        <main>
          <TelevisionInterruption message="TECHNICAL DIFFICULTIES" headline="Temporarily off air."
            actions={<button type="button" className="btn btn-primary" onClick={retry}>Try again</button>}>
            Something didn&apos;t quite go to plan. Give it another try.
          </TelevisionInterruption>
        </main>
      </body>
    </html>
  );
}
