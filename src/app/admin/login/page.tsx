import { redirect } from "next/navigation";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { currentHqAdmin } from "@/lib/hq-session";
import { hqTestOrigin } from "@/lib/hq-policy.mjs";
import { HqLoginForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata = { title: "SimbaCasa Administration", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await currentHqAdmin()) redirect("/admin");
  return <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-md border border-petrol bg-background shadow-[4px_4px_0_var(--color-petrol-deep)] sm:my-12">
    <WindowTitleBar label="SimbaCasa Administration" />
    <div className="space-y-4 p-5 sm:p-6">
      <h1 className="v6-h1 text-petrol">Behind the scenes.</h1>
      <p>Welcome to the SimbaCasa admin area.</p>
      {hqTestOrigin() ? <HqLoginForm /> : <p role="status">HQ sign-in is unavailable in this environment.</p>}
      <p className="text-sm text-ink-muted">Restricted to authorised team members.</p>
    </div>
  </section>;
}
