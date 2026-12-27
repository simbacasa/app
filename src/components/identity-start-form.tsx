"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { noteIdentityStarted } from "@/lib/launch-analytics";

export function IdentityStartForm({ action, lang, label, buttonClassName, children }: {
  action: string;
  lang: "en" | "de";
  label: string;
  buttonClassName: string;
  children?: ReactNode;
}) {
  const submitted = useRef(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function reset() {
      submitted.current = false;
      setPending(false);
    }
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  function start(event: FormEvent<HTMLFormElement>) {
    if (submitted.current) {
      event.preventDefault();
      return;
    }
    submitted.current = true;
    setPending(true);
    noteIdentityStarted();
  }

  return <form action={action} method="post" className="space-y-2" onSubmit={start} aria-busy={pending}>
    <input type="hidden" name="lang" value={lang} />
    {children}
    <button type="submit" className={buttonClassName} disabled={pending}>
      {pending ? (lang === "de" ? "Verifizierung wird geöffnet …" : "Opening verification…") : label}
    </button>
    <span className="sr-only" role="status">{pending
      ? (lang === "de" ? "Verifizierung wird geöffnet." : "Opening verification.")
      : ""}</span>
  </form>;
}
