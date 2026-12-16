import { CookieSettings } from "@/components/analytics-consent";
import { MembershipDeclarationLink } from "@/components/membership-declaration-link";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { Fragment, type ReactNode } from "react";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { HistoryBack } from "@/components/v6/history-back";
import { LEGAL_DRAFT_DATE, type LegalBlock, type LegalDocument } from "@/lib/legal-documents";

/** A legal page: the English text first, then the German, each with its own sections. */
export function LegalPage({ en, de, children }: { en: LegalDocument; de: LegalDocument; children?: ReactNode }) {
  return (
    <div className="legal-document mx-auto max-w-3xl px-4 pb-12 pt-4 sm:px-6">
      <div className="legal-navigation mb-2"><HistoryBack fallback="/" /></div>
      <article className="border border-petrol bg-paper">
        <WindowTitleBar label="SimbaCasa" className="legal-navigation" />
        <div className="px-4 pb-8 pt-5 sm:px-8 sm:pt-7">
          <Language doc={en} lang="en" first />
          <hr className="my-9 border-line" />
          <Language doc={de} lang="de" />
          {children}
        </div>
      </article>
    </div>
  );
}

function Language({ doc, lang, first }: { doc: LegalDocument; lang: "en" | "de"; first?: boolean }) {
  const de = lang === "de";
  const Title = first ? "h1" : "h2";
  const SectionTitle = first ? "h2" : "h3";
  return (
    <div id={de ? "deutsch" : "english"} className="scroll-mt-6" lang={lang}>
      <Title className="v6-h1 text-petrol">{doc.title}</Title>
      {process.env.NODE_ENV !== "production" && <p className="mt-2 text-sm text-ink-muted">
        {doc.draftNote} · {de ? "12. Dezember 2026" : LEGAL_DRAFT_DATE}
      </p>}
      <a className="legal-navigation v6-link inline-flex min-h-11 items-center" href={de ? "#english" : "#deutsch"} lang={de ? "en" : "de"}>
        {de ? "Read in English" : "Auf Deutsch lesen"}
      </a>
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
        <section key={section.id} id={section.id} className="mt-6 scroll-mt-6">
          <SectionTitle className="v6-h2 text-petrol">{section.title}</SectionTitle>
          <div className="mt-2 space-y-3 text-ink-soft leading-relaxed">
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
  const parts = text.split(/(hello@simbacasa\.com|simbacasa\.com\/[a-z/-]+|https:\/\/business\.safety\.google\/adsprocessorterms\/|https:\/\/policies\.google\.com\/privacy)/);
  return parts.map((part, i) => {
    if (part === "hello@simbacasa.com") return <a key={i} className="v6-link break-words" href={`mailto:${part}`}>{part}</a>;
    if (part.startsWith("https://")) return <a key={i} className="v6-link break-words" href={part}>{part}</a>;
    if (!part.startsWith("simbacasa.com/")) return <Fragment key={i}>{part}</Fragment>;
    const href = part.slice("simbacasa.com".length);
    if (renewalTestEnabled() && (href === "/membership/withdraw" || href === "/membership/cancel")) {
      return <MembershipDeclarationLink key={i} className="v6-link" de={de} withdraw={href.endsWith("withdraw")}>{part}</MembershipDeclarationLink>;
    }
    return <a key={i} className="v6-link" href={de && href.startsWith("/membership/") ? `${href}?lang=de` : href}>{part}</a>;
  });
}
