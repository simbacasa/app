"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { dropInvitation, keepInvitation, useKeptInvitation } from "@/lib/kept-invitation";

/** Remembers an open invitation, or forgets one that doesn't work or is already on an account. */
export function KeepInvitation({ code, open }: { code: string; open: boolean }) {
  useEffect(() => {
    if (open) keepInvitation(code);
    else dropInvitation(code);
  }, [code, open]);
  return null;
}

/** Someone who signed in elsewhere goes back to the invitation they opened before. */
export function ReturnToInvitation() {
  const kept = useKeptInvitation();
  const path = usePathname();
  const router = useRouter();
  const href = kept && `/join/${encodeURIComponent(kept)}`;
  useEffect(() => {
    if (href && path !== href) router.replace(href);
  }, [href, path, router]);
  return null;
}
