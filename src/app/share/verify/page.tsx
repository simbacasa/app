import type { Metadata } from "next";
import Link from "next/link";
import { HelloScene } from "@/components/hello-scene";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitation request · SimbaCasa", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function VerifyInvitationRequest({ searchParams }: {
  searchParams: Promise<{ token?: string; result?: string }>;
}) {
  const { token, result } = await searchParams;
  const sent = result === "sent";
  const valid = !result && typeof token === "string" && /^[\w-]{43}$/.test(token);
  return <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol bg-paper">
    <WindowTitleBar label="Invitation request" />
    <div className="space-y-3 p-5">
      {(sent || valid) && <HelloScene sent={sent} />}
      <h1 className="v6-h1">{sent ? "Request sent." : valid ? "Confirm your email" : "This confirmation is unavailable."}</h1>
      {sent ? <p>If the member sends you an invitation, you’ll receive it by email.</p>
        : valid ? <form method="post" action="/api/shared-invitations/verify" className="space-y-3">
          <p>Confirm your email address to send your invitation request.</p>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn btn-primary">Send my request</button>
        </form> : <p>The link may have expired or the post may no longer be active.</p>}
      <Link href="/" className="v6-link action-text inline-flex min-h-11 items-center">Explore SimbaCasa</Link>
    </div>
  </section>;
}
