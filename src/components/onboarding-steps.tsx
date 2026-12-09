import type { ReactNode } from "react";

export function OnboardingStage({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 flex items-center gap-2 font-retro text-lg text-petrol">
      <span aria-hidden="true" className="size-1.5 shrink-0 bg-gold" />
      {children}
    </p>
  );
}
