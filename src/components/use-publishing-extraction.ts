"use client";

import { useRef } from "react";

/** New extraction can update fields it previously filled, while keeping user edits and restored drafts. */
export function usePublishingExtraction<Fields extends Record<string, unknown>>(fields: Fields) {
  const baseline = useRef(fields);
  return function apply<Key extends keyof Fields>(key: Key, value: Fields[Key], write: (next: Fields[Key]) => void) {
    if (JSON.stringify(fields[key]) !== JSON.stringify(baseline.current[key])) return;
    baseline.current = { ...baseline.current, [key]: value };
    write(value);
  };
}
