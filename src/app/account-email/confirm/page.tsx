import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { AutoSubmitForm } from "@/components/auto-submit-form";

export const metadata = { robots: { index: false }, referrer: "no-referrer" as const };

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string; lang?: string }> }) {
  const { token, lang } = await searchParams;
  const de = lang === "de";
  return <section data-focused-screen className="special-window mx-auto my-6 w-[calc(100%-1.5rem)] max-w-md border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]" lang={de ? "de" : "en"}>
    <WindowTitleBar label="SimbaCasa" />
    <AutoSubmitForm action="/api/account-email/confirm" method="post" className="space-y-4 p-5">
      <h1 className="v6-h2">{de ? "Bestätige deine E-Mail-Adresse" : "Confirm your email address"}</h1>
      <input type="hidden" name="token" value={typeof token === "string" ? token : ""} />
      <input type="hidden" name="lang" value={de ? "de" : "en"} />
      <button className="btn btn-primary" type="submit">{de ? "E-Mail-Adresse bestätigen" : "Confirm email address"}</button>
    </AutoSubmitForm>
  </section>;
}
