import type { ReactNode } from "react";
import { WindowTitleBar } from "./window-title-bar";

export function RetroError({
  children, title = "Something needs your attention", action, className = "",
}: {
  children: ReactNode;
  title?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-delete bg-surface shadow-[2px_2px_0_var(--color-line)] ${className}`}>
      <WindowTitleBar label={title} action={action} tone="error" />
      <div role="alert" className="px-3 py-2.5 text-sm text-ink">
        {children}
      </div>
    </div>
  );
}
