import Link from "next/link";

const tabs = [
  ["members", "Members", "/admin/membership"],
  ["invoices", "Invoices", "/admin/membership?tab=invoices"],
  ["declarations", "Cancellations and withdrawals", "/admin?view=declarations"],
  ["failed", "Failed payments", "/admin/membership?tab=failed"],
] as const;

export function MembershipTabs({ current }: { current: (typeof tabs)[number][0] }) {
  return <nav aria-label="Memberships" className="my-4 flex flex-wrap gap-2">
    {tabs.map(([key, label, href]) => <Link key={key} href={href} aria-current={current === key ? "page" : undefined}
      className={`btn ${current === key ? "btn-primary" : "btn-secondary"}`}>{label}</Link>)}
  </nav>;
}
