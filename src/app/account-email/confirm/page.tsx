import { ApplicationScene } from "@/components/v6/application-scene";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const metadata = { robots: { index: false }, referrer: "no-referrer" as const };

/**
 * The link only opens this page. The address is confirmed when the person presses the button.
 * Don't send the form by itself: mail scanners that open links would use up the one-time link
 * before the person clicks it. After the press, the route sends a signed-in member whose address
 * is confirmed straight on to their next step.
 */
export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string; lang?: string }> }) {
  const { token, lang } = await searchParams;
  const de = lang === "de";
  return <section data-focused-screen className="special-window mx-auto my-6 w-[calc(100%-1.5rem)] max-w-md border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]" lang={de ? "de" : "en"}>
    <WindowTitleBar label="SimbaCasa" />
    <ApplicationScene scene="email" />
    <form action="/api/account-email/confirm" method="post" className="space-y-4 p-5">
      <h1 className="v6-h2">{de ? "Bestätige deine E-Mail-Adresse" : "Confirm your email address"}</h1>
      <input type="hidden" name="token" value={typeof token === "string" ? token : ""} />
      <input type="hidden" name="lang" value={de ? "de" : "en"} />
      <button className="btn btn-primary" type="submit">{de ? "E-Mail-Adresse bestätigen" : "Confirm email address"}</button>
    </form>
  </section>;
}
