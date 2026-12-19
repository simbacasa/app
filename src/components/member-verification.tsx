import Link from "next/link";
import { VerifiedMark } from "./brand/trust";

const copy = {
  en: {
    title: "Verified member",
    description: "This member's identity has been checked and their participation in the SimbaCasa community approved.",
    scope: "Verification helps establish identity but does not guarantee the reliability of a home-sharing arrangement.",
    trust: "A community built on trust ›",
  },
  de: {
    title: "Verifiziertes Mitglied",
    description: "Die Identität dieses Mitglieds wurde überprüft und die Aufnahme in die SimbaCasa-Community bestätigt.",
    scope: "Die Verifizierung dient der Identitätsprüfung, ist jedoch keine Garantie für die Zuverlässigkeit einer Wohnvereinbarung.",
    trust: "Eine Gemeinschaft, die auf Vertrauen baut ›",
  },
};

export function MemberVerification({ locale }: { locale: keyof typeof copy }) {
  const text = copy[locale];
  return (
    <details className="relative w-full">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
        <VerifiedMark label={text.title} />
        <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center rounded-full border border-current text-[10px] leading-none text-petrol">i</span>
      </summary>
      <div className="absolute right-0 z-10 w-[min(19rem,calc(100vw-2.5rem))] border border-petrol bg-paper p-3 text-sm shadow-sm sm:left-0 sm:right-auto">
        <p className="font-semibold">{text.title}</p>
        <p className="mt-1 text-ink-soft">{text.description}</p>
        <p className="mt-2 text-ink-soft">{text.scope}</p>
        <Link href={locale === "de" ? "/about?lang=de#trust" : "/about#trust"} className="v6-link inline-flex min-h-11 items-center">{text.trust}</Link>
      </div>
    </details>
  );
}
