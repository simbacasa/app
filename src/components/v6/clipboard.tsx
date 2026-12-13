import type { ReactNode } from "react";

export function Clipboard({ children, close }: { children: ReactNode; close?: ReactNode }) {
  return (
    <div className="rules-clipboard">
      <div aria-hidden="true" className="rules-clipboard-clip" />
      <div className="relative z-10 flex min-h-0 flex-col bg-paper">
        {close}
        <div data-dialog-body className="rules-clipboard-paper min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-4 text-left sm:px-5 sm:pt-4 sm:pb-5">
          {children}
        </div>
      </div>
    </div>
  );
}
