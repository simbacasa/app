import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { LionSeal } from "@/components/v6/lion-seal";

export function LoadingScreen() {
  return (
    <div className="site-loading fixed inset-0 z-[60] grid place-items-center overflow-auto bg-background p-5">
      <div role="status" className="w-full max-w-[25rem] border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line)]">
        <WindowTitleBar label="SimbaCasa" />

        <div className="grid justify-items-center gap-4 px-5 py-7 text-center sm:px-8 sm:py-9">
          <LionSeal size={35} />
          <p className="display max-w-[16rem] text-pretty text-[1.65rem] leading-tight text-petrol">
            Feeling Home, Wherever You Are!
          </p>
        </div>

        <div className="border-t border-line px-5 py-3.5 sm:px-8">
          <p className="text-sm text-ink-muted">Loading SimbaCasa…</p>
          <div aria-hidden className="mt-2 h-3 overflow-hidden border border-line-strong bg-petrol-tint p-px">
            <div className="site-loading-bar h-full w-1/3" />
          </div>
        </div>
      </div>
    </div>
  );
}
