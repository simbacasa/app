export function MatchSummary({ fit, unknown, reasons = [], label, locale = "en" }: {
  fit: number;
  unknown?: boolean;
  reasons?: string[];
  label?: string | null;
  locale?: "en" | "de";
}) {
  const de = locale === "de";
  const status = unknown ? (de ? "Nachfragen lohnt sich" : "Worth checking")
    : fit === 100 ? (de ? "Passt zu deiner Suche" : "Fits your search")
      : (de ? "Passt fast" : "Almost a match");
  return label || reasons.length > 0 ? (
    <details className="text-sm text-petrol">
      <summary className="min-h-8 cursor-pointer content-center font-medium">{status}</summary>
      {label && <p className="text-ink-muted">{label}</p>}
      {reasons.length > 0 && <ul className="space-y-0.5 text-ink-muted">{reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>}
    </details>
  ) : <p className="text-sm font-medium text-petrol">{status}</p>;
}
