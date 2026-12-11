import type { FormEvent } from "react";

export type PublishingSteps = {
  draftPath: string;
  step: 0 | 1 | 2;
  formId: string;
  onEditStep?: (step: 0 | 1, target?: string) => void;
  onPublished: (id: number) => void;
  setBusy: (busy: boolean) => void;
};

export function publishingStep({ currentTarget }: FormEvent<HTMLFormElement>) {
  const section = currentTarget.querySelector<HTMLElement>("[data-publishing-step]:not([hidden])");
  if (!section) return true;
  return Array.from(section.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"))
    .every((field) => field.reportValidity());
}
