"use client";

import { useState } from "react";
import { RetroDialog } from "./v6/retro-dialog";

/** Asks first, because putting a post back up can need a membership. */
export function PauseButton({ kind, disabled, onPause }: { kind: "post" | "search"; disabled: boolean; onPause: () => void }) {
  const [asking, setAsking] = useState(false);
  return <>
    <button type="button" className="btn btn-secondary" aria-haspopup="dialog" aria-label={`Pause ${kind}`} disabled={disabled} onClick={() => setAsking(true)}>Pause</button>
    {asking && <RetroDialog title={`Pause your ${kind}?`} compactFooter onClose={() => setAsking(false)}
      footer={<div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => setAsking(false)}>Keep it up</button>
        <button type="button" className="btn btn-primary" onClick={() => { setAsking(false); onPause(); }}>Pause {kind}</button>
      </div>}>
      <p>Nobody will see it until you put it back up. You may need a membership for that.</p>
    </RetroDialog>}
  </>;
}
