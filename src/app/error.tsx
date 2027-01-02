"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { TelevisionInterruption } from "@/components/v6/television-interruption";
import { reportBrowserError } from "@/lib/browser-reports";

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export default function ErrorBoundary({ error, retry }: { error: unknown; retry: () => void }) {
  const path = usePathname();
  const memberScreen = path !== "/admin" && !path?.startsWith("/admin/");
  const offline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
  // An error with a digest happened on the server, which has already reported it.
  useEffect(() => {
    if (navigator.onLine && !(error instanceof Error && "digest" in error)) reportBrowserError(error);
  }, [error]);
  return (
    <TelevisionInterruption
      special={memberScreen}
      message={offline ? "CONNECTION LOST" : "TECHNICAL DIFFICULTIES"}
      headline={offline ? "A little disconnected." : memberScreen ? "Temporarily off air." : "A little hiccup."}
      actions={<>
        <button type="button" className="btn btn-primary" onClick={retry}>Try again</button>
        {!offline && <Link href="/" className="v6-link action-text inline-flex min-h-11 items-center">Take me home</Link>}
      </>}>
      {offline ? "Check your internet connection and give it another try."
        : "Something didn't quite go to plan. Give it another try."}
    </TelevisionInterruption>
  );
}
