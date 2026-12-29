"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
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

/** Someone who opened an invitation goes back to it instead of being told to find one. */
export function InvitedNextStep({ children }: { children: ReactNode }) {
  const kept = useKeptInvitation();
  if (!kept) return children;
  return <>
    <p className="min-w-0 flex-1 basis-64">Your invitation is waiting.</p>
    <Link href={`/join/${encodeURIComponent(kept)}#door`} prefetch={false} className="btn btn-primary !min-h-12">Apply to join</Link>
  </>;
}
