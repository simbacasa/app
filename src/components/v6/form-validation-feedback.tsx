"use client";

import { FieldWarning } from "./field-warning";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function fieldIsGerman(field: HTMLElement) {
  return (field.closest("[lang]")?.getAttribute("lang") ?? "").startsWith("de")
    || new URLSearchParams(window.location.search).get("lang") === "de";
}

function limitCopy(field: HTMLInputElement, de: boolean): string | null {
  const { validity, min, max, type } = field;
  if (type === "date") {
    const day = (value: string) => new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "UTC" })
      .format(new Date(`${value}T00:00:00Z`));
    if (validity.badInput) return de ? "Gib ein vollständiges Datum ein." : "Enter a full date.";
    if (validity.rangeUnderflow) return de ? `Wähle den ${day(min)} oder einen späteren Tag.` : `Choose ${day(min)} or later.`;
    if (validity.rangeOverflow) return de ? `Wähle den ${day(max)} oder einen früheren Tag.` : `Choose ${day(max)} or earlier.`;
  }
  if (type === "number") {
    const number = (value: string) => new Intl.NumberFormat(de ? "de-DE" : "en-GB").format(Number(value));
    if (validity.badInput) return de ? "Gib eine Zahl ein." : "Enter a number.";
    if (validity.rangeUnderflow) return Number(min) > 0 && Number(min) < 1
      ? (de ? "Gib einen Betrag über 0 ein." : "Enter an amount above 0.")
      : (de ? `Gib ${number(min)} oder mehr ein.` : `Enter ${number(min)} or more.`);
    if (validity.rangeOverflow) return de ? `Gib höchstens ${number(max)} ein.` : `Enter ${number(max)} or less.`;
    if (validity.stepMismatch) return Number(field.step || 1) < 1
      ? (de ? "Gib höchstens zwei Nachkommastellen ein." : "Use no more than two decimal places.")
      : (de ? "Gib eine ganze Zahl ein." : "Enter a whole number.");
  }
  return null;
}

function validationCopy(field: Field, de: boolean): string {
  const { validity } = field;
  if (validity.customError) return field.validationMessage;
  if (field instanceof HTMLInputElement) {
    if (validity.typeMismatch && field.type === "email") return de ? "Gib eine gültige E-Mail-Adresse ein." : "Enter a valid email address.";
    if (validity.typeMismatch && field.type === "url") return de ? "Gib eine gültige Webadresse ein." : "Enter a valid web address.";
    if (validity.valueMissing && field.type === "checkbox") return de ? "Setze hier ein Häkchen." : "Tick this box to continue.";
    if (validity.valueMissing && field.type === "file") return de ? "Wähle eine Datei aus." : "Choose a file.";
  }
  if (field instanceof HTMLInputElement && !validity.valueMissing) {
    const limit = limitCopy(field, de);
    if (limit) return limit;
  }
  if (!validity.valueMissing) return field.validationMessage;

  const label = (field.getAttribute("aria-label") || field.labels?.[0]?.textContent || "")
    .replace(/\s+/g, " ").trim().replace(/[:*]+$/, "").trim();
  const name = label && label.length <= 60 ? label : null;
  if (field instanceof HTMLSelectElement || (field instanceof HTMLInputElement && field.type === "radio")) {
    return name && field instanceof HTMLSelectElement
      ? (de ? `Wähle eine Option für „${name}“.` : `Choose an option for “${name}”.`)
      : (de ? "Wähle eine Option." : "Choose an option.");
  }
  return name ? (de ? `Fülle „${name}“ aus.` : `Fill in “${name}”.`)
    : (de ? "Fülle dieses Feld aus." : "Fill in this field.");
}

export function FormValidationFeedback() {
  const pathname = usePathname();
  const [message, setMessage] = useState("");
  const [german, setGerman] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const messageId = useId();

  useEffect(() => {
    let firstInvalid: HTMLElement | undefined;
    let inlineMount: HTMLElement | undefined;
    let previousDescription: string | null = null;
    let previousInvalid: string | null = null;
    let pending: number | undefined;
    let nativeField: Field | undefined;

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
      nativeField = undefined;
      setMessage("");
      setAnchor(null);
    }

    function show(event: Event) {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) || !field.form) return;
      event.preventDefault();
      present(field, validationCopy(field, fieldIsGerman(field)), field);
    }

    function showPublishingIssue(event: Event) {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string" ||
          !(event.target instanceof HTMLElement)) return;
      present(event.target, event.detail);
    }

    function present(field: HTMLElement, message: string, input?: Field) {
      // The browser can report several invalid fields in one submission.
      if (pending !== undefined) return;
      clear();
      firstInvalid = field;
      nativeField = input;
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
        if (field.matches("input, textarea, select, button")) (picker ?? choice ?? field).after(inlineMount);
        else (field.closest("[data-validation-anchor]") ?? field).append(inlineMount);
        setAnchor(inlineMount);
        setMessage(message);
        setGerman(fieldIsGerman(field));
        field.scrollIntoView({ block: "center", inline: "nearest" });
        field.focus({ preventScroll: true });
      }, 0);
    }

    function onEdit(event: Event) {
      const target = event.target;
      const sameRadioGroup = nativeField instanceof HTMLInputElement && nativeField.type === "radio"
        && target instanceof HTMLInputElement && target.type === "radio"
        && nativeField.name && nativeField.name === target.name && nativeField.form === target.form;
      // A publishing issue on a group of choices is solved by any choice in that group.
      const sameChoices = !nativeField && firstInvalid instanceof HTMLInputElement
        && ["radio", "checkbox"].includes(firstInvalid.type)
        && target instanceof Node && firstInvalid.closest("fieldset")?.contains(target);
      if (target !== firstInvalid && !sameRadioGroup && !sameChoices) return;
      if (!nativeField || nativeField.validity.valid) clear();
      else if (pending === undefined) setMessage(validationCopy(nativeField, fieldIsGerman(nativeField)));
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
    ? createPortal(<FieldWarning id={messageId} german={german}>{message}</FieldWarning>, anchor)
    : null;
}
