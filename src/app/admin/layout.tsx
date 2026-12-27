import Link from "next/link";
import { LionSeal } from "@/components/v6/lion-seal";
import { openSupportCounts } from "@/lib/stay-feedback";
import { currentHqAdmin, hqCanReadConcerns, hqCanWrite } from "@/lib/hq-session";
import { telegramSignUpsEnabled } from "@/lib/telegram-sign-ups";
import { signOutHq } from "./login/actions";

const sections = [
  ["Community", [["Overview", "/admin"], ["Insights", "/admin/insights"], ["Applications", "/admin?view=applications"], ["Verification", "/admin?view=verification"], ["Members", "/admin?view=members"]]],
  ["Marketplace", [["Home offers", "/admin/operations?tab=offers"], ["Home searches", "/admin/operations?tab=searches"], ["Connections", "/admin/operations?tab=connections"], ["Public Stay Reviews", "/admin/operations?tab=experiences"], ["Support & Reports", "/admin?view=reports"]]],
  ["Operations", [["City Artwork", "/admin/city-artwork"], ["Memberships", "/admin/membership"], ["Telegram", "/admin/operations?tab=telegram"], ["Data clean-up", "/admin/operations?tab=retention"], ["Settings", "/admin/operations?tab=settings"], ["Telegram sign-ups", "/admin/telegram-sign-ups"]]],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentHqAdmin();
  if (!admin) return children;
  const open = admin.role === "owner" ? await openSupportCounts() : null;
  const waiting = open ? open.support + open.reports + open.feedback + (hqCanReadConcerns(admin) ? open.stays : 0) : 0;
  const badge = waiting > 0 && <span className="ml-2 inline-block min-w-6 bg-gold px-1.5 text-center text-petrol-deep">{waiting}<span className="sr-only"> waiting</span></span>;
  const navigation = <nav aria-label="HQ">
    {sections.filter(([name]) => admin.role === "owner" || name === "Community").map(([name, pages]) => (
      <div key={name} className="mb-4">
        <p className="px-3 text-xs font-medium text-background/80">{name}</p>
        {pages.filter(([label, href]) => (admin.role === "owner" || label !== "Members") && (label !== "Telegram sign-ups" || telegramSignUpsEnabled())).map(([label, href]) =>
          <Link className="block min-h-10 px-3 py-1.5 font-retro text-lg hover:bg-background/15 focus-visible:outline-offset-[-3px]" key={href} href={href}>{label}{label === "Support & Reports" && badge}</Link>
        )}
      </div>
    ))}
  </nav>;
  return <div className="min-h-dvh bg-page">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-petrol bg-background px-3 py-2 sm:px-5">
      <Link href="/admin" className="flex items-center gap-2 font-retro text-2xl text-petrol"><LionSeal size={32} /> SimbaCasa HQ</Link>
      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        {!hqCanWrite(admin) && <span>Read-only access</span>}
        <span className="break-all">{admin.email} · {admin.role}</span>
        <form action={signOutHq}><button className="btn btn-secondary">Sign out</button></form>
      </div>
    </header>
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden min-h-[calc(100dvh-4rem)] bg-petrol px-2 py-4 text-background lg:block">
        <div className="sticky top-4">{navigation}</div>
      </aside>
      <div className="min-w-0">
        <details className="bg-petrol p-3 text-background lg:hidden">
          <summary className="cursor-pointer font-retro text-xl">HQ navigation{badge}</summary>
          {navigation}
        </details>
        {children}
      </div>
    </div>
  </div>;
}
