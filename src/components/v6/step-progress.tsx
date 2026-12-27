import type { Ref } from "react";

const steps = ["Create post", "Review post"] as const;

export function PublishingProgress({ step, focusRef }: {
  step: 0 | 1;
  focusRef?: Ref<HTMLOListElement>;
}) {
  return (
    <ol ref={focusRef} data-publishing-progress="" className="publishing-steps"
      aria-label="Publishing steps" tabIndex={focusRef ? -1 : undefined}>
      {steps.map((label, index) => (
        <li key={label} data-reached={index <= step || undefined} aria-current={index === step ? "step" : undefined}>
          {index + 1}. {label}
        </li>
      ))}
    </ol>
  );
}
