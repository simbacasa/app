"use client";

import { useEffect, useState } from "react";
import { TelevisionPattern } from "./television-pattern";

export function useDelayedPending(pending: boolean) {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!pending) {
      setElapsed(false);
      return;
    }
    const timer = window.setTimeout(() => setElapsed(true), 400);
    return () => window.clearTimeout(timer);
  }, [pending]);

  return pending && elapsed;
}

export function TelevisionLoading({ caption = "Tuning in...", className = "" }: {
  caption?: string;
  className?: string;
}) {
  return (
    <div role="status" className={className}>
      <TelevisionPattern message={caption} tuning />
    </div>
  );
}
