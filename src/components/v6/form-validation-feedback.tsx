"use client";

import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RetroError } from "./retro-error";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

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
        setMessage(field.validationMessage);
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
      title="Check this field"
      className={dialog ? "absolute inset-x-2 bottom-2 z-10" : "fixed inset-x-4 bottom-24 z-[100] mx-auto max-w-md sm:bottom-5"}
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
