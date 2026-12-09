import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { gateLinks } from "@/lib/member-gate";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { NavTab } from "@/components/v6/nav-tab";

export const dynamic = "force-dynamic";
export const metadata = { title: "Members only · SimbaCasa" };

/**
 * A visitor tapped Post, My Posts or Profile in the bottom bar. Say what it
 * is for and offer Join or Sign in, then bring them back to where they were
 * heading. Signed-in people go straight there.
 */
export default async function MembersOnlyPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const gate = gateLinks((await searchParams).to);
  const user = await currentUser().catch(() => null);
  if (user) redirect(gate.path);

  return (
    <div className="mx-auto max-w-md px-5 pt-10 pb-10 sm:pt-16">
      {gate.key && <NavTab tab={gate.key} />}
      <section aria-labelledby="members-only-title"
               className="border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Members only" />
        <div className="px-5 py-6 sm:px-7">
          <h1 id="members-only-title" className="v6-h2 text-petrol">{gate.line}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            SimbaCasa is a members-only group. Joining takes a few simple steps.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={gate.join} className="btn btn-primary">Join SimbaCasa</Link>
            <Link href={gate.logIn} className="btn btn-secondary">Sign in</Link>
          </div>
        </div>
      </section>
      <Link href="/search" className="v6-link mt-5 inline-flex min-h-11 items-center gap-1 text-sm">
        <span aria-hidden>‹</span> Back to Explore
      </Link>
    </div>
  );
}
