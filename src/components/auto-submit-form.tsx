"use client";

import { useEffect, useRef } from "react";

/** A form that sends itself once on load. Its own submit button stays as the fallback. */
export function AutoSubmitForm(props: React.ComponentProps<"form">) {
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    form.current?.requestSubmit();
  }, []);
  return <form ref={form} {...props} />;
}
