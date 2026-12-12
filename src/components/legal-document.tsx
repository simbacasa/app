import { Fragment, type ReactNode } from "react";
import { HistoryBack } from "@/components/v6/history-back";
import { LEGAL_DRAFT_DATE, type LegalBlock, type LegalDocument } from "@/lib/legal-documents";

/** A legal page: the English text first, then the German, each with its own sections. */
export function LegalPage({ en, de, children }: { en: LegalDocument; de: LegalDocument; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-prose px-4 pt-4 pb-12">
      <div className="sticky top-0 z-10 mb-2 bg-background"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">{en.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">{en.draftNote} · {LEGAL_DRAFT_DATE}</p>
      <a className="v6-link mt-2 inline-block text-sm" href="#deutsch" lang="de">Deutsche Fassung: {de.title}</a>
      <Language doc={en} lang="en" />
      <hr className="my-12 border-line" />
      <div id="deutsch" className="scroll-mt-6" lang="de">
        <h1 className="text-2xl font-medium tracking-tight">{de.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{de.draftNote} · 12. Dezember 2026</p>
      </div>
      <Language doc={de} lang="de" />
      {children}
    </div>
  );
}

function Language({ doc, lang }: { doc: LegalDocument; lang: "en" | "de" }) {
  return (
    <div lang={lang}>
      {doc.sections.map((section) => (
        <section key={section.id} id={section.id} className="mt-8 scroll-mt-6">
          <h2 className="font-medium">{section.title}</h2>
          <div className="mt-2 space-y-3 text-ink-soft leading-relaxed">
            {section.body.map((block, i) => <Block key={i} block={block} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block !== "string") {
    return <ul className="list-disc space-y-1 pl-5">{block.list.map((item) => <li key={item}><Linked text={item} /></li>)}</ul>;
  }
  return <p><Linked text={block} /></p>;
}

/** Shows simbacasa.com/… as a link to that page on this site. */
function Linked({ text }: { text: string }) {
  const parts = text.split(/(simbacasa\.com\/[a-z/-]+)/);
  return parts.map((part, i) => part.startsWith("simbacasa.com/")
    ? <a key={i} className="v6-link" href={part.slice("simbacasa.com".length)}>{part}</a>
    : <Fragment key={i}>{part}</Fragment>);
}
