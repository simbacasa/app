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
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const dismiss = useRef<() => void>(() => {});

  useEffect(() => {
    let firstInvalid: HTMLElement | undefined;
    let pending: number | undefined;

    function clear() {
      window.clearTimeout(pending);
      pending = undefined;
      firstInvalid?.removeAttribute("data-validation-error");
      firstInvalid = undefined;
      setMessage("");
      setDialog(null);
      setAnchor(null);
    }

    function show(event: Event) {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) || !field.form) return;
      event.preventDefault();
      present(field, validationCopy(field));
    }

    function showPublishingIssue(event: Event) {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string" ||
          !(event.target instanceof HTMLElement)) return;
      present(event.target, event.detail);
    }

    function present(field: HTMLElement, message: string) {
      // The browser can report several invalid fields in one submission.
      if (pending !== undefined) return;
      firstInvalid?.removeAttribute("data-validation-error");
      firstInvalid = field;
      pending = window.setTimeout(() => {
        pending = undefined;
        if (!field.isConnected) return clear();
        field.setAttribute("data-validation-error", "");
        setDialog(field.closest<HTMLDialogElement>("dialog[open]"));
        setAnchor(field.closest<HTMLElement>("[data-validation-anchor]"));
        setMessage(message);
        field.scrollIntoView({ block: "center", inline: "nearest" });
        field.focus({ preventScroll: true });
      }, 0);
    }

    function onEdit(event: Event) {
      if (event.target === firstInvalid) clear();
    }

    dismiss.current = clear;
    document.addEventListener("invalid", show, true);
    document.addEventListener("publishing-validation", showPublishingIssue);
    document.addEventListener("input", onEdit);
    document.addEventListener("change", onEdit);
    document.addEventListener("submit", clear, true);
    return () => {
      document.removeEventListener("invalid", show, true);
      document.removeEventListener("publishing-validation", showPublishingIssue);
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
      className={anchor ? "mt-2" : dialog ? "absolute inset-x-2 bottom-2 z-10" : "fixed inset-x-4 bottom-4 z-[100] mx-auto max-w-md"}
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
  return anchor ? createPortal(alert, anchor) : dialog ? createPortal(alert, dialog) : alert;
}
