import Link from "next/link";
import { PRINCIPLES } from "@/lib/principles";

export function HouseRulesContent({ onNavigate, keepPlace = false, standalone = false }: { onNavigate?: () => void; keepPlace?: boolean; standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h2";
  const RuleHeading = standalone ? "h2" : "h3";
  return (
    <>
      <Heading className="v6-h2 text-petrol">Mi casa, su casa.</Heading>
      <p className="mt-1 text-[0.9375rem] leading-snug text-ink-muted">Five little things that make sharing a home feel right.</p>
      <ol role="list" className="mt-3 space-y-2.5">
        {PRINCIPLES.map(([title, description], i) => (
          <li key={title} className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-2.5">
            <span aria-hidden="true" className="display text-[1.375rem] leading-none text-petrol">{i + 1}</span>
            <div className="text-[0.9375rem] leading-snug text-ink">
              <RuleHeading className="display text-lg leading-tight text-petrol">{title}</RuleHeading>
              <p className="mt-0.5">{description}</p>
              {i === 4 && (
                <Link href="/about#trust" onNavigate={onNavigate} target={keepPlace ? "_blank" : undefined}
                      rel={keepPlace ? "noopener" : undefined} className="v6-link inline-flex min-h-11 items-center">How trust works here</Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
