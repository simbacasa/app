import Link from "next/link";
import { HqNav, type HqNavSection } from "@/components/hq-nav";
import { LionSeal } from "@/components/v6/lion-seal";
import { currentHqAdmin, hqCanReadConcerns, hqCanWrite } from "@/lib/hq-session";
import { hqOpenWork } from "@/lib/hq-work";
import { telegramSignUpsEnabled } from "@/lib/telegram-sign-ups";
import { signOutHq } from "./login/actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentHqAdmin();
  if (!admin) return children;
  const owner = admin.role === "owner";
  const work = await hqOpenWork(owner, hqCanReadConcerns(admin));
  const page = (label: string, href: string, waiting = 0) => ({ label, href, waiting });
  // Most used first. What we only look at now and then is at the bottom.
  const sections: HqNavSection[] = [
    { name: "", pages: [page("Overview", "/admin")] },
    { name: "Every day", pages: [
      page("Applications", "/admin?view=applications", work.applications),
      page("ID checks", "/admin?view=verification", work.idPhotos),
      ...(owner ? [
        page("Support & Reports", "/admin?view=reports", work.support + work.reports + work.feedback + work.stays),
        page("Members", "/admin?view=members"),
        page("Memberships", "/admin/membership", work.withdrawals + work.contacts + work.payments),
      ] : []),
    ] },
    ...(owner ? [{ name: "Homes and stays", pages: [
      page("Home offers", "/admin/operations?tab=offers"),
      page("Home searches", "/admin/operations?tab=searches"),
      page("Stays", "/admin/operations?tab=connections", work.claims),
      page("Public Stay Reviews", "/admin/operations?tab=experiences", work.disputed + work.no),
    ] }] : []),
    { name: "Now and then", pages: [
      page("Insights", "/admin/insights"),
      ...(owner ? [
        page("Telegram", "/admin/operations?tab=telegram", work.telegram),
        page("City Artwork", "/admin/city-artwork"),
        page("Data clean-up", "/admin/operations?tab=retention"),
        page("Settings and log", "/admin/operations?tab=settings"),
        ...(telegramSignUpsEnabled() ? [page("Telegram sign-ups", "/admin/telegram-sign-ups")] : []),
      ] : []),
    ] },
  ];
  return <div className="min-h-dvh bg-page">
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-petrol bg-background px-3 py-2 sm:px-5">
      <Link href="/admin" className="flex items-center gap-2 font-retro text-2xl text-petrol"><LionSeal size={32} /> SimbaCasa HQ</Link>
      {owner && <form action="/admin" role="search" className="order-last flex w-full gap-2 sm:order-none sm:w-auto sm:max-w-md sm:grow">
        <input type="hidden" name="view" value="members" />
        <input type="search" name="q" className="field min-w-0 grow" maxLength={100} required
          aria-label="Find a member by name, email or Telegram username" placeholder="Find a member" />
        <button className="btn btn-secondary shrink-0">Find</button>
      </form>}
      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        {!hqCanWrite(admin) && <span>Read-only access</span>}
        <span className="hidden break-all md:inline">{admin.email} · {admin.role}</span>
        <form action={signOutHq}><button className="btn btn-secondary">Sign out</button></form>
      </div>
    </header>
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
      <HqNav sections={sections} />
      <div className="min-w-0">{children}</div>
    </div>
  </div>;
}
