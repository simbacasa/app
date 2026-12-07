/**
 * The home snapshot: a disposable-camera date imprint in a photo's corner.
 *
 * The date is when the home was *shared* (the listing's publication date),
 * never presented as when the photo was taken: we don't know that.
 * No filters on the photo itself: listing photos stay accurate.
 */
export function formatStamp(date: Date | number): string {
  const d = typeof date === "number" ? new Date(date) : date;
  const yy = String(d.getUTCFullYear()).slice(2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `'${yy} ${mm} ${dd}`;
}

export function DateStamp({
  date, className = "", label = "Shared on",
}: { date: Date | number; className?: string; label?: string }) {
  const d = typeof date === "number" ? new Date(date) : date;
  const readable = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <span
      className={`retro pointer-events-none select-none text-retro leading-none ${className}`}
      style={{
        color: "var(--color-gold)",
        // A faint orange bloom, like light leaking into film. Also keeps the
        // digits legible on bright photos.
        textShadow: "0 0 1px rgb(255 120 20 / 0.9), 0 0 6px rgb(255 110 0 / 0.55), 0 1px 1px rgb(0 0 0 / 0.35)",
      }}
      title={`${label} ${readable}`}
    >
      <span className="sr-only">{label} {readable}</span>
      <span aria-hidden>{formatStamp(d)}</span>
    </span>
  );
}

/** A photo with the stamp in its bottom-right corner. */
export function SnapshotPhoto({
  src, alt = "", date, className = "", imgClassName = "", stampClassName = "", eager = false,
}: {
  src: string; alt?: string; date?: Date | number | null;
  className?: string; imgClassName?: string; stampClassName?: string; eager?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-line ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading={eager ? "eager" : "lazy"}
           className={`size-full object-cover ${imgClassName}`} />
      {date != null && (
        <DateStamp date={date} className={`absolute right-3 bottom-2.5 ${stampClassName}`} />
      )}
    </div>
  );
}

/**
 * Where a real photo will go. Used only on brand pages when no listing photo
 * is available (local work without a database). Says so, rather than
 * pretending with stock imagery.
 */
export function PhotoPlaceholder({ label = "Member photo", className = "", date }:
  { label?: string; className?: string; date?: Date | number }) {
  return (
    <div className={`relative overflow-hidden bg-petrol-tint text-petrol ${className}`}>
      <div className="absolute inset-0 halftone opacity-[0.12]" />
      <span className="absolute left-3 top-3 text-[0.6875rem] font-semibold tracking-[0.1em] uppercase">{label}</span>
      {date != null && <DateStamp date={date} className="absolute right-3 bottom-2.5" />}
    </div>
  );
}
