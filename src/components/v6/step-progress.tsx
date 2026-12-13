import type { Ref } from "react";

export function StepProgress({ labels, step, focusRef, publishing = false }: {
  labels: readonly string[];
  step: number;
  focusRef?: Ref<HTMLDivElement>;
  publishing?: boolean;
}) {
  return (
    <div ref={focusRef} data-publishing-progress={publishing ? "" : undefined}
      className="grid grid-cols-2 gap-3 font-retro text-lg leading-tight text-petrol"
      aria-live="polite" tabIndex={focusRef ? -1 : undefined}>
      {labels.map((label, index) => (
        <div key={label} aria-current={index === step ? "step" : undefined}>
          <span aria-hidden="true" className={`mb-1 block h-1 ${index <= step ? "bg-petrol" : "bg-line-strong"}`} />
          {label}
        </div>
      ))}
    </div>
  );
}
