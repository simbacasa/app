/**
 * Trust indicators: small, clean, factual. They confirm a fact the platform
 * actually checked, and claim nothing beyond it. "ID checked" means an admin
 * compared a photo ID with a selfie — not that the person is reliable.
 */

/** A 10-scallop rosette: the logo's radial rhythm at icon size. */
function Rosette({ size, className }: { size: number; className: string }) {
  const pts: string[] = [];
  const n = 10;
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 === 0 ? 10 : 8.6;
    pts.push(`${(12 + Math.cos(a) * r).toFixed(2)},${(12 + Math.sin(a) * r).toFixed(2)}`);
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
      <polygon points={pts.join(" ")} fill="currentColor" strokeLinejoin="round"
               stroke="currentColor" strokeWidth={1.6} />
      <path d="M8.2 12.3l2.5 2.4 5.1-5.2" fill="none" stroke="#fff" strokeWidth={2}
            strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VerifiedMark({
  label = "ID checked", size = 16, className = "", quiet = false,
}: { label?: string; size?: number; className?: string; quiet?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-petrol ${className}`}>
      <Rosette size={size} className="text-petrol shrink-0" />
      <span className={quiet ? "sr-only" : "text-xs font-medium"}>{label}</span>
    </span>
  );
}

/** A fact the host committed to, shown as a commitment (not a certificate). */
export function PledgeMark({ className = "", prominent = false, gold = false }: { className?: string; prominent?: boolean; gold?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-ink ${className}`}
          title="The host signed SimbaCasa's Fair Rent Pledge when posting. It's their promise, not a price check by us.">
      <svg viewBox="0 0 16 16" width={prominent ? 20 : 14} height={prominent ? 20 : 14} aria-hidden className={gold ? "text-[#936415]" : "text-petrol"}>
        <path d="M8 1.5v13M3 4.5h10M3 4.5l-2 5h4zM13 4.5l-2 5h4z" fill="none" stroke="currentColor"
              strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className={prominent ? "text-sm font-semibold text-petrol" : "text-xs font-medium"}>Fair Rent Pledge</span>
    </span>
  );
}
