"use client";

import { useState } from "react";
import { houseGuideText, type HouseNote } from "@/lib/house-notes";

/** Print it, keep it as a PDF or paste it somewhere else. */
export function TakeAlong({ pdf, heading, notes }: { pdf: string; heading: string; notes: HouseNote[] }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(houseGuideText(heading, notes));
      setCopied("yes");
    } catch { setCopied("no"); }
  }
  return <div>
    <div className="flex flex-wrap gap-2">
      <a href={pdf} target="_blank" rel="noopener" className="btn btn-secondary">Print or save as PDF</a>
      <button type="button" className="btn btn-secondary" onClick={() => void copy()}>{copied === "yes" ? "Copied" : "Copy as text"}</button>
    </div>
    <p role="status" className="mt-1 text-sm text-ink-muted empty:hidden">{copied === "no" ? "Your browser didn’t let us copy it. The PDF works too." : null}</p>
  </div>;
}
