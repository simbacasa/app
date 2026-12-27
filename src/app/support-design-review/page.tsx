import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ProfileAccountActions } from "@/components/member-profile/controls";
import { SupportSimbaCasa } from "@/components/support-simbacasa";

export default async function SupportDesignReview({ searchParams }: {
  searchParams: Promise<{ plan?: string; view?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { plan, view } = await searchParams;
  const paying = plan === "paying";
  const profile = `/support-design-review?plan=${paying ? "paying" : "free"}`;
  if (view === "support") return <SupportSimbaCasa profileHref={profile} />;

  return <div className="mx-auto max-w-3xl px-4 py-6 sm:px-5 lg:max-w-5xl">
    <nav aria-label="Profile preview" className="mb-5 flex flex-wrap gap-2">
      <Link href="/support-design-review?plan=free" aria-current={!paying ? "page" : undefined} className="btn btn-secondary">Free member preview</Link>
      <Link href="/support-design-review?plan=paying" aria-current={paying ? "page" : undefined} className="btn btn-secondary">Paying member preview</Link>
    </nav>
    <h1 className="v6-h1 mb-4 text-petrol">Your profile.</h1>
    <header className="mb-5 grid grid-cols-[clamp(6.75rem,32vw,9rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
      <Avatar name="Noah" image={null} size="profile" />
      <div>
        <h2 className="v6-h2">Noah</h2>
        <p className="text-sm text-ink-muted">Member since December 2026</p>
        <button type="button" className="btn btn-primary mt-3" disabled>Edit profile</button>
      </div>
    </header>
    <ProfileAccountActions telegramHandle={null} telegramLinked={false} isBanned={false} canInvite
      accountEmail={null} verificationStatus="verified" de={false} paidMembership={paying}
      membershipTitle={paying ? "Manage membership" : "Membership"}
      membershipContent={<p>{paying ? "Roaring Membership" : "Free community membership"}</p>}
      supportHref={`${profile}&view=support`} />
    <section className="mt-6 border-t border-petrol/20 pt-4">
      <h2 className="v6-h2">A little about me.</h2>
      <p className="text-sm text-ink-muted">Home is where the good conversations are.</p>
    </section>
  </div>;
}
