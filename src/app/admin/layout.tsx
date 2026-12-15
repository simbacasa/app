import Link from "next/link";
import { LionSeal } from "@/components/v6/lion-seal";
import { currentHqAdmin, hqCanWrite } from "@/lib/hq-session";
import { signOutHq } from "./login/actions";

const sections = [
  ["Community", [["Overview", "/admin"], ["Community & Insights", "/admin/insights"], ["Applications", "/admin#applications"], ["Verification", "/admin#verification"], ["Members", "/admin#members"]]],
  ["Marketplace", [["Home offers", "/admin/operations?tab=offers"], ["Home searches", "/admin/operations?tab=searches"], ["Connections", "/admin/operations?tab=connections"], ["Reports", "/admin#reports"]]],
  ["Operations", [["Memberships", "/admin/membership"], ["Telegram", "/admin/operations?tab=telegram"], ["Settings", "/admin/operations?tab=settings"]]],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await currentHqAdmin();
  if (!admin) return children;
  const navigation = <nav aria-label="HQ">
    {sections.filter(([name]) => admin.role === "owner" || name === "Community").map(([name, pages]) => (
      <div key={name} className="mb-4">
        <p className="px-3 text-xs font-medium text-background/80">{name}</p>
        {pages.filter(([label, href]) => (admin.role === "owner" || label !== "Members") && (admin.lane !== "legacy" || !href.includes("/operations") && href !== "/admin/insights")).map(([label, href]) =>
          <Link className="block min-h-10 px-3 py-1.5 font-retro text-lg hover:bg-background/15 focus-visible:outline-offset-[-3px]" key={href} href={href}>{label}</Link>
        )}
      </div>
    ))}
  </nav>;
  return <div className="min-h-dvh bg-page">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-petrol bg-background px-3 py-2 sm:px-5">
      <Link href="/admin" className="flex items-center gap-2 font-retro text-2xl text-petrol"><LionSeal size={32} /> SimbaCasa HQ</Link>
      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        {admin.lane === "oidc" && <form method="post" action="/admin/login/start">
          <button className="btn btn-secondary" type="submit">Verify again</button>
        </form>}
        {!hqCanWrite(admin, false) && <span>Read-only access</span>}
        {hqCanWrite(admin, false) && !hqCanWrite(admin) && <span>
          {process.env.HQ_OIDC_PROVIDER === "google"
            ? "Sensitive actions need a fresh Google sign-in with two steps."
            : "Verify again to use sensitive actions."}
        </span>}
        <span className="break-all">{admin.email} · {admin.role}</span>
        {admin.lane === "legacy" ? <Link className="btn btn-secondary" href="/">Back to site</Link> : <form action={signOutHq}><button className="btn btn-secondary">Sign out</button></form>}
      </div>
    </header>
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden min-h-[calc(100dvh-4rem)] bg-petrol px-2 py-4 text-background lg:block">
        <div className="sticky top-4">{navigation}</div>
      </aside>
      <div className="min-w-0">
        <details className="bg-petrol p-3 text-background lg:hidden">
          <summary className="cursor-pointer font-retro text-xl">HQ navigation</summary>
          {navigation}
        </details>
        {children}
      </div>
    </div>
  </div>;
}
