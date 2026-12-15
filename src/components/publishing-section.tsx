import type { ReactNode } from "react";

export function PublishingSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-[#E8E1D6] pt-4">
      <div>
        <h2 className="v6-h2 !text-[1.375rem]">{title}</h2>
        {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
