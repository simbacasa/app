import type { Ref } from "react";

const steps = ["Create post", "Review post"] as const;

export function PublishingStepTabs({ step, focusRef }: {
  step: 0 | 1;
  focusRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={focusRef} data-publishing-progress="" className="publishing-step-tabs"
      aria-label="Publishing steps" tabIndex={focusRef ? -1 : undefined}>
      {steps.map((label, index) => (
        <span key={label} className="retro-tab" aria-current={index === step ? "step" : undefined}>
          {label}
        </span>
      ))}
    </div>
  );
}
