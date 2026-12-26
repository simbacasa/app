"use client";

import { RetroDialog } from "./v6/retro-dialog";
import { PageLink as Link } from "./v6/page-navigation-loading";

/** Forms mark themselves with data-unsaved while leaving would lose what someone added. */
export function hasUnsavedStep() {
  return document.querySelector("[data-unsaved]") !== null;
}

export function LeavePageDialog({ href, onStay }: { href: string; onStay: () => void }) {
  return <RetroDialog title="Leave this page?" onClose={onStay} framed compactFrame seafoam closeLabel="Stay"
    footer={<div className="flex flex-wrap items-center gap-2">
      <button className="btn btn-primary" type="button" onClick={onStay}>Stay</button>
      <Link className="btn btn-secondary" href={href}>Leave</Link>
    </div>}>
    <p>What you added on this step won’t be saved.</p>
  </RetroDialog>;
}
