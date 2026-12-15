"use client";

import { useState } from "react";
import { Notification } from "./notification";

export function Moment({ title, children, className }: {
  title: string; children: React.ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return <Notification tone="success" title={title} className={className} action={
    <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="status-notice__close">×</button>
  }>{children}</Notification>;
}
