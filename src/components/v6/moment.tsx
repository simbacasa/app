"use client";

import type { PostCategory } from "@/lib/post-category-colours";
import { useState } from "react";
import { Notification } from "./notification";

export function Moment({ title, children, className, postKind }: {
  title: string; children: React.ReactNode; className?: string; postKind?: PostCategory;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return <Notification tone="success" title={title} postKind={postKind} className={`${className ?? ""}${postKind ? " post-category-rule" : ""}`} action={
    <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="status-notice__close">×</button>
  }>{children}</Notification>;
}
