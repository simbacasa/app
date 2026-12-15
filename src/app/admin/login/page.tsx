import { redirect } from "next/navigation";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { currentHqAdmin, allowedLane } from "@/lib/hq-session";
import { HqLoginForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata = { title: "SimbaCasa Administration", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const lane = await allowedLane().catch(() => null);
  const { error } = await searchParams;
  if (lane && !error && await currentHqAdmin()) redirect("/admin");
  return <section className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-md border border-petrol bg-background shadow-[4px_4px_0_var(--color-petrol-deep)] sm:my-12">
    <WindowTitleBar label="SimbaCasa Administration" />
    <div className="space-y-4 p-5 sm:p-6">
      <h1 className="v6-h1 text-petrol">Behind the scenes.</h1>
      <p>Welcome to the SimbaCasa admin area.</p>
      {lane?.kind === "local" && <HqLoginForm />}
      {lane?.kind === "oidc" && <form method="post" action="/admin/login/start" className="space-y-3">
        {error && <p role="alert" className="border border-petrol bg-petrol/10 p-3 font-medium text-petrol">
          That sign-in didn't let you in. Use your simbacasa.com Google account with two-step verification turned on. Still stuck? Ask the team to check your access.
        </p>}
        <button className="btn btn-primary" type="submit">{process.env.HQ_OIDC_PROVIDER === "google" ? "Continue with Google" : "Continue with staff sign-in"}</button>
      </form>}
      {!lane && <p role="status">HQ sign-in is unavailable in this environment.</p>}
      <p className="text-sm text-ink-muted">Restricted to authorised team members.</p>
    </div>
  </section>;
}
