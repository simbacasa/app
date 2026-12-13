"use client";

import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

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
  const messageId = useId();

  useEffect(() => {
    let firstInvalid: HTMLElement | undefined;
    let inlineMount: HTMLElement | undefined;
    let previousDescription: string | null = null;
    let previousInvalid: string | null = null;
    let pending: number | undefined;

    function clear() {
      window.clearTimeout(pending);
      pending = undefined;
      if (firstInvalid && inlineMount) {
        firstInvalid.removeAttribute("data-validation-error");
        if (previousDescription === null) firstInvalid.removeAttribute("aria-describedby");
        else firstInvalid.setAttribute("aria-describedby", previousDescription);
        if (previousInvalid === null) firstInvalid.removeAttribute("aria-invalid");
        else firstInvalid.setAttribute("aria-invalid", previousInvalid);
      }
      inlineMount?.remove();
      inlineMount = undefined;
      firstInvalid = undefined;
      setMessage("");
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
      clear();
      firstInvalid = field;
      pending = window.setTimeout(() => {
        pending = undefined;
        if (!field.isConnected) return clear();
        field.setAttribute("data-validation-error", "");
        previousDescription = field.getAttribute("aria-describedby");
        previousInvalid = field.getAttribute("aria-invalid");
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", [previousDescription, messageId].filter(Boolean).join(" "));
        inlineMount = document.createElement("span");
        const picker = field.closest("[data-validation-picker]");
        const choice = field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type)
          ? field.closest("label") : null;
        if (field.matches("input, textarea, select")) (picker ?? choice ?? field).after(inlineMount);
        else (field.closest("[data-validation-anchor]") ?? field).append(inlineMount);
        setAnchor(inlineMount);
        setMessage(message);
        field.scrollIntoView({ block: "center", inline: "nearest" });
        field.focus({ preventScroll: true });
      }, 0);
    }

    function onEdit(event: Event) {
      if (event.target === firstInvalid) clear();
    }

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
  }, [messageId, pathname]);

  return anchor && message
    ? createPortal(<span id={messageId} className="field-validation-message" role="alert">{message}</span>, anchor)
    : null;
}
