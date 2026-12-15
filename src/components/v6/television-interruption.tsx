import type { ReactNode } from "react";
import { TelevisionPattern } from "./television-pattern";
import { WindowTitleBar } from "./window-title-bar";

export function TelevisionInterruption({ message, code, headline, children, actions, special = true }: {
  message: string;
  code?: string;
  headline: string;
  children: ReactNode;
  actions: ReactNode;
  special?: boolean;
}) {
  return (
    <div data-focused-screen className="mx-auto w-full max-w-xl px-4 py-8 sm:py-14">
      <section aria-labelledby="interruption-heading" className={`border border-petrol-deep bg-surface shadow-[3px_3px_0_var(--color-line-strong)] ${special ? "special-window" : ""}`}>
        <WindowTitleBar label="SimbaCasa" />
        <TelevisionPattern message={message} code={code} soft={special} />
        <div className="space-y-3 px-4 py-5 text-center sm:px-7">
          <h1 id="interruption-heading" className="v6-h2 text-petrol">{headline}</h1>
          <p className="text-ink-muted">{children}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">{actions}</div>
        </div>
      </section>
    </div>
  );
}
