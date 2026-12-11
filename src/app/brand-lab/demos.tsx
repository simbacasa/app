"use client";

import { useState } from "react";
import { HappyPopup } from "@/components/brand/happy-popup";
import { Sticker } from "@/components/brand/sticker";
import { PixelLion } from "@/components/brand/pixel-lion";

/** Replays the pop-up so its entrance can be judged. */
export function PopupDemo() {
  const [key, setKey] = useState(0);
  const [open, setOpen] = useState(true);
  return (
    <div className="flex flex-col items-start gap-4">
      {open ? (
        <HappyPopup key={key} title="simbacasa · id check" onClose={() => setOpen(false)}
          heading={<>You&apos;re in.</>}
          actions={<>
            <button className="btn btn-primary" onClick={() => setOpen(false)}>Make yourself at home</button>
            <button className="btn btn-secondary" onClick={() => setOpen(false)}>Later</button>
          </>}>
          <p className="display text-[1.25rem] text-ink italic -mt-1 mb-2">Welcome to the pride.</p>
          Your identity has been verified. Make yourself at home.
        </HappyPopup>
      ) : (
        <div className="h-[230px] w-full max-w-md grid place-items-center border border-dashed border-line-strong rounded-md text-sm text-ink-muted">
          Closed.
        </div>
      )}
      <button className="btn-tertiary" onClick={() => { setOpen(true); setKey((k) => k + 1); }}>
        Play it again
      </button>
    </div>
  );
}

export function StickerReplay() {
  const [key, setKey] = useState(0);
  return (
    <div>
      <div key={key} className="flex flex-wrap items-center gap-6">
        <Sticker kind="home" size={150} animate />
        <Sticker kind="fair" size={110} animate delay={140} />
        <Sticker kind="first-pride" size={170} animate delay={280} />
      </div>
      <button className="btn-tertiary mt-2" onClick={() => setKey((k) => k + 1)}>Replay sticker appearance</button>
    </div>
  );
}

export function PixelReplay() {
  const [key, setKey] = useState(0);
  return (
    <div className="flex items-end gap-6">
      <PixelLion key={key} size={108} reveal className="text-petrol" title="Pixel lion, loading" />
      <button className="btn-tertiary" onClick={() => setKey((k) => k + 1)}>Load again</button>
    </div>
  );
}

/** Tabs and filter chips, so their states can be tried. */
export function ControlsDemo() {
  const [tab, setTab] = useState<"homes" | "people">("homes");
  const [chips, setChips] = useState<Record<string, boolean>>({ "Entire home": true, "Pets allowed": false, "Anmeldung possible": true, "FLINTA only": false });
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="What to browse" className="flex gap-6 border-b border-line">
        {([["homes", "Homes on offer"], ["people", "People looking"]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                  className={`-mb-px border-b-2 pb-2.5 pt-1 text-[0.9375rem] font-medium transition-colors ${
                    tab === k ? "border-petrol text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(chips).map(([label, on]) => (
          <button key={label} type="button" aria-pressed={on} className="chip"
                  onClick={() => setChips((c) => ({ ...c, [label]: !on }))}>
            {on && (
              <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden>
                <path d="M2.5 6.2l2.3 2.2 4.7-4.8" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
