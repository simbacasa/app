import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { gateLinks } from "@/lib/member-gate";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { WelcomeScene } from "@/components/home-scenes";
import { NavTab } from "@/components/v6/nav-tab";

export const dynamic = "force-dynamic";
export const metadata = { title: "Members only · SimbaCasa" };

/**
 * A visitor tapped Post, My Posts or Profile in the bottom bar. Say what it
 * is for and offer Sign in (which also starts joining), then bring them back to where they were
 * heading. Signed-in people go straight there.
 */
export default async function MembersOnlyPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const gate = gateLinks(raw.to, raw);
  const user = await currentUser().catch(() => null);
  if (user) redirect(gate.path);

  return (
    <div className="mx-auto max-w-md px-5 pt-10 pb-10 sm:pt-16">
      <NavTab tab={gate.key === "share" || gate.key === "search" ? "explore" : gate.key ?? "explore"} />
      <section aria-labelledby="members-only-title"
               className="border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Members only" />
        <div className="px-5 py-6 sm:px-7">
          <WelcomeScene />
          <h1 id="members-only-title" className="v6-h2 text-petrol">{gate.line}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            SimbaCasa is an invitation-only community. New here? You can apply with an
            invite from a member or if you’re already in our Telegram group.
          </p>
          <Link href={gate.signIn} className="btn btn-primary mt-5">Sign in</Link>
        </div>
      </section>
      <Link href={gate.key === "share" ? "/" : gate.key === "search" ? "/explore" : gate.key ? "/explore" : gate.path} className="v6-link action-text mt-5 inline-flex min-h-11 items-center gap-1 text-sm">
        <span aria-hidden>‹</span> {gate.key === "share" || gate.key === "search" ? "Back" : gate.key ? "Back to Explore" : "Back"}
      </Link>
    </div>
  );
}
