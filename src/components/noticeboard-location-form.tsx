"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PlaceInput } from "@/components/place-input";

const CITY_LOOKUP = "lookup-city";

export function NoticeboardLocationForm({ section, name, selected, label, otherName, otherSelected, locale, children }: {
  section: string;
  name: string;
  selected: string;
  label: string;
  otherName: string;
  otherSelected: string;
  locale: "en" | "de";
  children: ReactNode;
}) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [lookup, setLookup] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (lookup) document.getElementById(`${id}-city`)?.focus();
  }, [id, lookup]);

  function update(value: string) {
    const params = new URLSearchParams();
    if (value) params.set(name, value);
    if (otherSelected) params.set(otherName, otherSelected);
    if (locale === "de") params.set("lang", locale);
    startTransition(() => router.push(`/${params.size ? `?${params}` : ""}#${section}`));
  }

  function closeLookup() {
    setLookup(false);
    if (selectRef.current) {
      selectRef.current.value = selected;
      selectRef.current.focus();
    }
  }

  return (
    <form action={`/#${section}`} aria-busy={pending}
          className="relative flex min-w-0 items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = selectRef.current?.value ?? selected;
            if (value !== CITY_LOOKUP) update(value);
          }}>
      {locale === "de" && <input type="hidden" name="lang" value={locale} />}
      {otherSelected && <input type="hidden" name={otherName} value={otherSelected} />}
      <label htmlFor={id} className="sr-only">{label}</label>
      <select ref={selectRef} key={selected} id={id} name={name} defaultValue={selected} disabled={pending}
              className="field min-h-11 min-w-0 w-full text-sm md:w-auto md:max-w-64"
              onChange={(event) => {
                if (event.currentTarget.value === CITY_LOOKUP) {
                  setLookup(true);
                  return;
                }
                setLookup(false);
                if (!window.matchMedia("(min-width: 48rem)").matches) event.currentTarget.form?.requestSubmit();
              }}>
        <option value="">All locations</option>
        {children}
        <option value={CITY_LOOKUP}>Search another city…</option>
      </select>
      {lookup && (
        <div className="absolute left-0 top-full z-30 mt-1 w-full min-w-[min(16rem,80vw)] border border-petrol bg-background p-2 shadow-sm"
             onKeyDown={(event) => {
               if (event.key === "Escape") {
                 event.preventDefault();
                 closeLookup();
               }
             }}>
          <label htmlFor={`${id}-city`} className="sr-only">Search for a city</label>
          <PlaceInput id={`${id}-city`} place={null} placeholder="Search for a city"
            onChange={(place) => {
              if (!place) return;
              closeLookup();
              update(`city:${place.name}`);
            }} />
          <button type="button" className="v6-link mt-1 min-h-11 text-sm" onClick={closeLookup}>Cancel</button>
        </div>
      )}
      <button type="submit" className="btn btn-secondary hidden min-h-11 md:inline-flex" disabled={pending || lookup}>Show</button>
      <span role="status" className={pending ? "absolute top-full mt-0.5 text-xs text-ink-muted" : "sr-only"}>
        {pending ? "Updating listings…" : ""}
      </span>
    </form>
  );
}
