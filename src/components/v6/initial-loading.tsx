"use client";

import { useSyncExternalStore, type ReactNode } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("readystatechange", onChange);
  return () => document.removeEventListener("readystatechange", onChange);
}

function isOpeningDocument() {
  return document.readyState === "loading";
}

const openingOnServer = () => true;

/** The streamed splash is visible only while the browser opens the document. */
export function InitialLoading({ children }: { children: ReactNode }) {
  const opening = useSyncExternalStore(subscribe, isOpeningDocument, openingOnServer);
  return opening ? children : null;
}
