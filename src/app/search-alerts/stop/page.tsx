import Link from "next/link";
import { redirect } from "next/navigation";
import { QuietScene } from "@/components/quiet-scene";
import { currentUser } from "@/lib/session";
import { stopSearchAlerts, validSearchAlertStopToken } from "@/lib/search-alert-consent";

export const metadata = { title: "Turn off search alerts · SimbaCasa", robots: { index: false }, referrer: "no-referrer" };

/**
 * Opened from an alert, without signing in. Opening the page changes nothing: mail scanners
 * follow links on their own, and would otherwise turn off alerts nobody asked to stop.
 */
export default async function StopSearchAlertsPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; done?: string }> }) {
  const [{ token, done }, viewer] = await Promise.all([searchParams, currentUser().catch(() => null)]);

  async function stop() {
    "use server";
    redirect(`/search-alerts/stop?done=${await stopSearchAlerts(token) ? "1" : "0"}`);
  }

  const settings = <Link href="/my-posts?searchAlerts=manage#my-posts-search" className="v6-link">My Posts</Link>;
  const signInFirst = viewer ? null : " You may need to sign in first.";
  return <section className="mx-auto max-w-xl px-5 py-8">
    <QuietScene off={done === "1"} />
    <h1 className="v6-h1 text-petrol">{done === "1" ? "Your search alerts are off." : "Turn off search alerts"}</h1>
    {done === "1" ? <p role="status" className="mt-3 text-ink-soft">You won’t get any more alerts about new homes. You can turn them on again in {settings}.{signInFirst}</p>
      : !validSearchAlertStopToken(token) ? <p role="alert" className="mt-3 text-ink-soft">This link doesn’t work any more. You can turn off your alerts in {settings}.{signInFirst}</p>
      : <form action={stop} className="mt-3">
        <p className="text-ink-soft">This turns off email and Telegram alerts for all your home searches. Your searches stay published.</p>
        <button type="submit" className="btn btn-primary mt-5">Turn off alerts</button>
        <p className="mt-4 text-sm text-ink-muted">Want to change just one search? Go to {settings}.{signInFirst}</p>
      </form>}
  </section>;
}
