import { Mascot } from "@/components/brand/mascot";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export function LoadingScreen({ opening = false, hq = false }: { opening?: boolean; hq?: boolean }) {
  return (
    <div className={`site-loading ${hq ? "site-loading-hq bg-page" : "bg-[#f0e6d3]"} fixed inset-0 z-[60] grid place-items-center overflow-auto p-4 ${opening ? "site-opening" : ""}`}>
      <div className={`w-full max-w-[25rem] border border-petrol-deep bg-paper shadow-[4px_4px_0_var(--color-line)] ${hq ? "" : "special-window"}`}>
        <WindowTitleBar label="SimbaCasa" />
        <div className="site-loading-body px-5 py-5 text-center sm:px-8 sm:py-6">
          <p className="display mx-auto max-w-[16rem] text-balance text-[1.65rem] leading-tight text-petrol">
            Feeling Home, Wherever You Are!
          </p>
          <div aria-hidden="true" className="site-loading-runway mx-auto mt-3 max-w-[17rem]">
            <div className="site-loading-track">
              <div className="site-loading-runner">
                <div className="relative">
                  <Mascot pose="trot" rays="soft" />
                  <span className="site-loading-paced-segments" />
                </div>
              </div>
            </div>
            <div className="site-loading-meter">
              {hq && <div className="site-loading-hq-segments" />}
            </div>
          </div>
          <p role="status" className="site-loading-caption mt-3 text-sm text-ink-muted">On your way home...</p>
        </div>
      </div>
    </div>
  );
}
