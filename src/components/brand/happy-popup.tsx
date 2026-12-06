/**
 * The happy pop-up: a contemporary nod to the desktop dialog of the 90s.
 *
 * Only for good news (ID checked, first post, joining The First Pride,
 * community milestones). Never for errors, payment failures, rejections or
 * anything to do with security: those get plain, serious UI.
 *
 * Petrol title bar, off-white body, a hairline border, a hard 1px offset
 * shadow (a printed edge rather than a soft float). No bevels.
 */
import { PixelLion } from "./pixel-lion";

export function HappyPopup({
  title = "simbacasa", heading, children, actions, onClose, className = "", animate = true,
}: {
  /** The small title-bar label. */
  title?: string;
  heading: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  onClose?: () => void;
  className?: string;
  animate?: boolean;
}) {
  return (
    <section role="status"
             className={`w-full max-w-md border border-ink bg-background text-ink ${animate ? "animate-pop" : ""} ${className}`}
             style={{ boxShadow: "5px 5px 0 0 var(--color-ink)", borderRadius: 3 }}>
      <header className="surface-petrol flex items-center justify-between gap-3 pl-3 pr-1.5 h-9 on-petrol">
        <span className="flex items-center gap-2 min-w-0">
          <PixelLion size={16} className="text-gold" />
          <span className="retro text-[1.0625rem] tracking-wide truncate lowercase">{title}</span>
        </span>
        {onClose ? (
          <button type="button" onClick={onClose} aria-label="Close"
                  className="size-7 grid place-items-center rounded-sm text-background/80 hover:text-background hover:bg-white/10">
            <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden>
              <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
            </svg>
          </button>
        ) : (
          <span aria-hidden className="flex gap-1 pr-1.5">
            <span className="size-2 bg-background/40" />
            <span className="size-2 bg-background/40" />
            <span className="size-2 bg-gold" />
          </span>
        )}
      </header>
      <div className="px-5 pt-5 pb-5 sm:px-6 sm:pt-6">
        <h2 className="display text-[2rem] leading-[1.05] tracking-tight">{heading}</h2>
        {children && <div className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-muted">{children}</div>}
        {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </section>
  );
}
