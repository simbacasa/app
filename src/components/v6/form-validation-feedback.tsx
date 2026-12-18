"use client";

import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RetroError } from "./retro-error";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function validationCopy(field: Field): string {
  if (!field.validity.valueMissing || field.validity.customError) return field.validationMessage;

  const label = (field.getAttribute("aria-label") || field.labels?.[0]?.textContent || "")
    .replace(/\s+/g, " ").trim().replace(/[:*]+$/, "").trim();
  const name = label && label.length <= 60 ? `“${label}”` : null;

  if (field instanceof HTMLSelectElement || (field instanceof HTMLInputElement && field.type === "radio")) {
    return name ? `Choose an option for ${name} to continue.` : "Choose an option to continue.";
  }
  if (field instanceof HTMLInputElement) {
    if (field.type === "checkbox") return "Tick the required box to continue.";
    if (field.type === "file") return "Choose a file to continue.";
  }
  return name ? `Fill in ${name} to continue.` : "Fill in the highlighted field to continue.";
}

export function FormValidationFeedback() {
  const pathname = usePathname();
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const dismiss = useRef<() => void>(() => {});

  useEffect(() => {
    let firstInvalid: Field | undefined;
    let pending: number | undefined;

    function clear() {
      window.clearTimeout(pending);
      pending = undefined;
      firstInvalid?.removeAttribute("data-validation-error");
      firstInvalid = undefined;
      setMessage("");
      setDialog(null);
    }

    function show(event: Event) {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) || !field.form) return;
      event.preventDefault();
      // The browser reports every invalid field in the same submission.
      if (pending !== undefined) return;
      firstInvalid?.removeAttribute("data-validation-error");
      firstInvalid = field;
      pending = window.setTimeout(() => {
        pending = undefined;
        if (!field.isConnected) return clear();
        field.setAttribute("data-validation-error", "");
        setDialog(field.closest<HTMLDialogElement>("dialog[open]"));
        setMessage(validationCopy(field));
        field.focus();
      }, 0);
    }

    function onEdit(event: Event) {
      if (event.target === firstInvalid) clear();
    }

    dismiss.current = clear;
    document.addEventListener("invalid", show, true);
    document.addEventListener("input", onEdit);
    document.addEventListener("change", onEdit);
    document.addEventListener("submit", clear, true);
    return () => {
      document.removeEventListener("invalid", show, true);
      document.removeEventListener("input", onEdit);
      document.removeEventListener("change", onEdit);
      document.removeEventListener("submit", clear, true);
      clear();
    };
  }, [pathname]);

  if (!message) return null;
  const alert = (
    <RetroError
      title="Before you continue"
      className={dialog ? "absolute inset-x-2 bottom-2 z-10" : "fixed inset-x-4 bottom-[calc(var(--v6-nav-h)+1rem)] z-[100] mx-auto max-w-md"}
      action={
        <button type="button" className="grid size-7 place-items-center border border-current text-xl leading-none"
          aria-label="Dismiss validation message" onClick={() => dismiss.current()}>
          ×
        </button>
      }
    >
      {message}
    </RetroError>
  );
  return dialog ? createPortal(alert, dialog) : alert;
}
