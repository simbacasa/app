import Link from "next/link";

export function InvitationPrivacyNotice({ de = false }: { de?: boolean }) {
  return <p id="invitation-privacy" className="mt-3 text-sm leading-relaxed text-ink-muted" lang={de ? "de" : "en"}>
    {de ? "Das Mitglied, das dich eingeladen hat, sieht, wenn du SimbaCasa beitrittst, und erhält eine Benachrichtigung."
      : "The member who invited you can see when you join SimbaCasa and will receive a notification."}{" "}
    <Link href={de ? "/privacy#deutsch" : "/privacy"} className="v6-link" target="_blank" rel="noopener">
      {de ? "Datenschutzerklärung" : "Privacy policy"}
    </Link>
  </p>;
}
