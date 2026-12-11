"use client";

import { useEffect } from "react";

/** Safari can shrink only its visual viewport when the keyboard opens. */
export function AppViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = document.body;
    if (!viewport) return;

    function sync() {
      if (!viewport) return;
      const active = document.activeElement;
      const editing = active instanceof HTMLTextAreaElement
        || (active instanceof HTMLInputElement && /^(text|search|email|url|tel|password|number)$/.test(active.type))
        || (active instanceof HTMLElement && active.isContentEditable);
      const keyboard = editing && viewport.scale === 1 && window.innerHeight - viewport.height > 100;

      shell.toggleAttribute("data-app-keyboard", keyboard);
      if (keyboard) shell.style.setProperty("--app-viewport-height", `${viewport.height}px`);
      else shell.style.removeProperty("--app-viewport-height");
    }

    viewport.addEventListener("resize", sync);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
      shell.removeAttribute("data-app-keyboard");
      shell.style.removeProperty("--app-viewport-height");
    };
  }, []);
  return null;
}
