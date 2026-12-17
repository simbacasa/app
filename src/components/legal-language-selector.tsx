"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { legalLanguage, legalLanguageCookie, type LegalLanguage } from "@/lib/legal-language";

export const legalLanguageEvent = "simbacasa:legal-language";

export function readLegalLanguage(): LegalLanguage {
  return legalLanguage(document.cookie.split("; ").find(item => item.startsWith(`${legalLanguageCookie}=`))?.split("=")[1]);
}

export function LegalLanguageSelector({ locale, onChange, disabled = false, titleBar = false, preserveSection = false, className = "" }: {
  locale: LegalLanguage;
  onChange?: (locale: LegalLanguage) => void;
  disabled?: boolean;
  titleBar?: boolean;
  preserveSection?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  function choose(language: LegalLanguage) {
    document.cookie = `${legalLanguageCookie}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    window.dispatchEvent(new Event(legalLanguageEvent));
    if (onChange) {
      onChange(language);
      return;
    }
    const query = new URLSearchParams(search?.toString());
    query.set("lang", language);
    let hash = preserveSection ? window.location.hash : "";
    if (preserveSection && !hash) {
      const bar = document.querySelector(".legal-document .window-title-bar");
      const top = (bar?.getBoundingClientRect().bottom ?? 0) + 32;
      for (const section of document.querySelectorAll(".legal-document section[id]")) {
        if (section.getBoundingClientRect().top <= top) hash = `#${section.id}`;
      }
    }
    router.replace(`${pathname}?${query}${hash}`, { scroll: false });
  }

  return <div role="group" aria-label={locale === "de" ? "Sprache für rechtliche Informationen" : "Language for legal information"}
              className={`inline-flex shrink-0 items-center gap-1 font-retro text-base leading-none text-petrol ${titleBar ? "bg-paper px-1" : ""} ${className}`}>
    {(["en", "de"] as const).map((language, index) => <span key={language} className="inline-flex items-center gap-1">
      {index === 1 && <span aria-hidden="true">/</span>}
      <button type="button" lang={language} aria-label={language === "en" ? "English" : "Deutsch"} aria-pressed={locale === language}
              className="inline-flex min-h-8 items-center px-1 underline-offset-2 hover:underline aria-pressed:underline focus-visible:outline-2"
              disabled={disabled} onClick={() => choose(language)}>
        {language.toUpperCase()}
      </button>
    </span>)}
  </div>;
}
