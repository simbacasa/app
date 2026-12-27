import { LegalLanguageSelector } from "./legal-language-selector";
import type { LegalLanguage } from "@/lib/legal-language";
import { CookieSettings } from "@/components/analytics-consent";
import { MembershipDeclarationLink } from "@/components/membership-declaration-link";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { Fragment, type ReactNode } from "react";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { HistoryBack } from "@/components/v6/history-back";
import { LEGAL_DRAFT_DATE, type LegalBlock, type LegalDocument } from "@/lib/legal-documents";

/** Render a single complete legal document in the selected language. */
export function LegalPage({ en, de, locale, children }: { en: LegalDocument; de: LegalDocument; locale: LegalLanguage; children?: ReactNode }) {
  return <LegalDocumentFrame locale={locale}>
    <LegalDocumentContent doc={locale === "de" ? de : en} lang={locale} />
    {children}
  </LegalDocumentFrame>;
}

export function LegalDocumentFrame({ locale, consolidated = false, children }: {
  locale: LegalLanguage;
  consolidated?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="legal-document mx-auto max-w-3xl px-4 pb-12 pt-4 sm:px-6">
      <div className="legal-navigation mb-2"><HistoryBack fallback="/" /></div>
      <article className="border border-petrol bg-paper">
        <WindowTitleBar label="SimbaCasa" className={`legal-navigation ${consolidated ? "sticky top-0 z-10" : ""}`} action={<LegalLanguageSelector locale={locale} titleBar preserveSection={consolidated} />} />
        <div className="px-4 pb-8 pt-5 sm:px-8 sm:pt-7">
          {children}
        </div>
      </article>
    </div>
  );
}

export function LegalDocumentContent({ doc, lang, sectionTitleId }: {
  doc: LegalDocument;
  lang: LegalLanguage;
  sectionTitleId?: string;
}) {
  const Title = sectionTitleId ? "h2" : "h1";
  const Subheading = sectionTitleId ? "h3" : "h2";
  const de = lang === "de";
  return (
    <div id={sectionTitleId ? undefined : de ? "deutsch" : "english"} className="scroll-mt-6" lang={lang}>
      <Title id={sectionTitleId} className="v6-h1 text-petrol">{doc.title}</Title>
      {process.env.NODE_ENV !== "production" && <p className="mt-2 text-sm text-ink-muted">
        {doc.draftNote} · {de ? "12. Dezember 2026" : LEGAL_DRAFT_DATE}
      </p>}
      {doc.sections.some(section => section.id === (de ? "de-analytics" : "analytics")) &&
        <div className="legal-navigation"><CookieSettings de={de} /></div>}
      {doc.sections.length > 3 && <nav aria-label={de ? "Inhaltsverzeichnis" : "Contents"}
        className="legal-navigation my-2 border-y border-line py-2">
        <details>
          <summary className="v6-link min-h-11 cursor-pointer py-2">{de ? "Inhaltsverzeichnis" : "Contents"}</summary>
          <ul className="grid gap-x-4 sm:grid-cols-2">
            {doc.sections.map(section => <li key={section.id}><a className="v6-link inline-flex min-h-11 items-center text-sm" href={`#${section.id}`}>{section.title}</a></li>)}
          </ul>
        </details>
      </nav>}
      {doc.sections.map((section) => (
        <section key={section.id} id={section.id} className={`mt-6 ${sectionTitleId ? "scroll-mt-14" : "scroll-mt-6"}`}>
          <Subheading className="v6-h2 text-petrol">{section.title}</Subheading>
          {section.id === "terms-membership" && <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a className="v6-link inline-flex min-h-11 items-center text-sm" href={de ? "/membership/cancel?lang=de" : "/membership/cancel?lang=en"}>
              {de ? "Mitgliedschaft kündigen" : "Cancel membership"}
            </a>
            <a className="v6-link inline-flex min-h-11 items-center text-sm font-semibold" href={de ? "/membership/withdraw?lang=de" : "/membership/withdraw?lang=en"}>
              {de ? "Vertrag widerrufen" : "Withdraw from contract"}
            </a>
          </div>}
          <div className="mt-2 space-y-3 font-sans text-ink-soft leading-relaxed">
            {section.body.map((block, i) => <Block key={i} block={block} de={de} />)}
            {(section.id === "analytics" || section.id === "de-analytics") && <CookieSettings de={de} />}
          </div>
        </section>
      ))}
    </div>
  );
}

function Block({ block, de }: { block: LegalBlock; de: boolean }) {
  if (typeof block !== "string") {
    return <ul className="list-disc space-y-1 pl-5">{block.list.map((item) => <li key={item}><Linked text={item} de={de} /></li>)}</ul>;
  }
  return <p><Linked text={block} de={de} /></p>;
}

/** Shows simbacasa.com/… as a link to that page on this site. */
function Linked({ text, de }: { text: string; de: boolean }) {
  const parts = text.split(/(hello@simbacasa\.com|\+49(?: \d+)+|simbacasa\.com\/[a-z/-]+|https:\/\/business\.safety\.google\/adsprocessorterms\/|https:\/\/policies\.google\.com\/privacy)/);
  return parts.map((part, i) => {
    if (part === "hello@simbacasa.com") return <a key={i} className="v6-link break-words" href={`mailto:${part}`}>{part}</a>;
    if (part.startsWith("+49")) return <a key={i} className="v6-link whitespace-nowrap" href={`tel:${part.replaceAll(" ", "")}`}>{part}</a>;
    if (part.startsWith("https://")) return <a key={i} className="v6-link break-words" href={part}>{part}</a>;
    if (!part.startsWith("simbacasa.com/")) return <Fragment key={i}>{part}</Fragment>;
    const href = part.slice("simbacasa.com".length);
    if (membershipPaymentsEnabled() && (href === "/membership/withdraw" || href === "/membership/cancel")) {
      return <MembershipDeclarationLink key={i} className="v6-link" de={de} withdraw={href.endsWith("withdraw")}>{part}</MembershipDeclarationLink>;
    }
    return <a key={i} className="v6-link" href={de && href.startsWith("/membership/") ? `${href}?lang=de` : href}>{part}</a>;
  });
}
