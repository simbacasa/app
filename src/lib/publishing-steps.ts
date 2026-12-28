import type { DraftRevision, DraftSnapshot } from "./account-draft-types";
import type { FormEvent } from "react";

export type PublishingSteps = {
  draftPath: string;
  draftSnapshot?: DraftSnapshot;
  onSnapshot?: (snapshot: string) => void;
  setDraftUploadBusy?: (busy: boolean) => void;
  setDraftUploadFailure?: (failed: boolean) => void;
  saveForPublish?: (snapshot: string) => Promise<DraftRevision>;
  ownerId: string;
  onRequirement: (telegramUsername?: "missing" | "unavailable") => void;
  step: 0 | 1;
  formId: string;
  entryVisible: boolean;
  setEntryVisible: (visible: boolean) => void;
  onEditStep?: (step: 0 | 1, target?: string) => void;
  onPublished: (id: number, publicSharing: boolean) => void;
  setBusy: (busy: boolean) => void;
  /** Saves the draft, closes the editor and opens My Posts. */
  onManagePosts: () => void;
};

export function publishingStep({ currentTarget }: FormEvent<HTMLFormElement>) {
  const fields = currentTarget.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "[data-publishing-step] :is(input, select, textarea)",
  );
  return Array.from(fields).every((field) => field.closest("[hidden]") || field.reportValidity());
}

/** Report a form rule that needs more than the native input constraints. */
export function reportPublishingIssue(form: HTMLFormElement, id: string, message: string) {
  const section = form.querySelector<HTMLElement>(`[id="${id}"]`);
  if (!section || section.closest("[hidden]")) return false;
  const control = section.matches("input, select, textarea, button") ? section
    : section.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)") ?? section;
  control.dispatchEvent(new CustomEvent("publishing-validation", { bubbles: true, detail: message }));
  return true;
}


export type PublishingGateResponse = {
  error?: string;
  id?: number;
  created?: boolean;
  needsPublishingMembership?: boolean;
  needsMembership?: boolean;
  needsOnboarding?: boolean;
  needsIdCheck?: boolean;
  needsTelegramUsername?: "missing" | "unavailable";
};

export function publishingGateFailed(status: number, body: PublishingGateResponse) {
  return status === 401 || body.needsMembership || body.needsOnboarding || body.needsIdCheck || Boolean(body.needsTelegramUsername);
}
