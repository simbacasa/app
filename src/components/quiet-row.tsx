import type { ReactNode } from "react";

/** A question and one link in the list at the end of My Posts. */
export function QuietRow({ question, children }: { question: string; children: ReactNode }) {
  return <li className="flex flex-wrap items-center justify-between gap-x-4 py-1.5">
    <span className="text-sm text-ink-muted">{question}</span>
    {children}
  </li>;
}
