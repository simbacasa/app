const steps = ["Your profile", "House Rules", "Identity verification"] as const;

export function OnboardingSteps({ current }: { current: (typeof steps)[number] }) {
  return (
    <ol aria-label="Onboarding progress" className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
      {steps.map((step, index) => (
        <li key={step} aria-current={step === current ? "step" : undefined}
            className={step === current ? "font-semibold text-petrol" : undefined}>
          {index > 0 && <span aria-hidden="true" className="mr-2 text-ink-muted">→</span>}
          {step}
        </li>
      ))}
    </ol>
  );
}
