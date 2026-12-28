"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { leaveWindow } from "@/lib/window-history";
import { PublishingWindow } from "@/components/publishing-window";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

export function PublishingRoute({ kind, entry }: { kind: PublishingKind; entry: PublishingEntry }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  return open && <PublishingWindow key={"ready" in entry ? entry.ready.accountDraft?.id ?? kind : kind} kind={kind} entry={entry} page onNavigate={() => setOpen(false)} onClose={() => {
    setOpen(false);
    leaveWindow(() => router.replace("/my-posts"));
  }} />;
}
