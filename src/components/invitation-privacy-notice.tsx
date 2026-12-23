"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LegalLanguageSelector, readLegalLanguage } from "./legal-language-selector";
import type { LegalLanguage } from "@/lib/legal-language";

export function InvitationPrivacyNotice({ de: initialGerman = false, language, showPrivacyLink = true }: { de?: boolean; language?: LegalLanguage; showPrivacyLink?: boolean }) {
  const [locale, setLocale] = useState<LegalLanguage>(initialGerman ? "de" : "en");
  useEffect(() => setLocale(readLegalLanguage()), []);
  const de = (language ?? locale) === "de";
  return <div className="relative mt-3">
    {!language && <div className="flex justify-end"><LegalLanguageSelector locale={locale} onChange={setLocale} /></div>}
    <p id="invitation-privacy" className="text-sm leading-relaxed text-ink-muted" lang={de ? "de" : "en"}>
    {de ? "Das Mitglied, das dich eingeladen hat, sieht, wenn du SimbaCasa beitrittst, und erhält eine Benachrichtigung."
      : "The member who invited you can see when you join SimbaCasa and will receive a notification."}
    {showPrivacyLink && <>{" "}<Link href={de ? "/legal?lang=de#privacy" : "/legal#privacy"} className="v6-link" target="_blank" rel="noopener">
      {de ? "Datenschutzerklärung" : "Privacy policy"}
    </Link></>}
    </p>
    <p className="mt-2 text-sm leading-relaxed text-ink-muted" lang={de ? "de" : "en"}>
      {de ? "Wenn ihr beide möchtet, könnt ihr eure Verbindung später in den Datenschutzeinstellungen auf euren Profilen sichtbar machen."
        : "If you both want to, you can choose to show your connection on your profiles later in your privacy settings."}
    </p>
  </div>;
}
