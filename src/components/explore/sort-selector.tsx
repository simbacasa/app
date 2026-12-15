"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";

export function ExploreSort({ current, newest, fit, locale }: {
  current: "newest" | "fit"; newest: string; fit?: string; locale: "en" | "de";
}) {
  const router = useRouter();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const [open, setOpen] = useState(false);
  const de = locale === "de";
  const options = [
    { value: "newest", label: de ? "Neueste" : "Newest", href: newest },
    ...(fit ? [{ value: "fit", label: de ? "Beste Treffer" : "Best match", href: fit }] : []),
  ];
  const selected = options.findIndex(option => option.value === (fit ? current : "newest"));

  function show(index: number) {
    setOpen(true);
    requestAnimationFrame(() => items.current[index]?.focus());
  }

  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  function menuKeys(event: KeyboardEvent, index: number) {
    const last = options.length - 1;
    const next = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (event.key === "Escape" || next !== undefined) {
      event.preventDefault();
      if (next === undefined) close();
      else items.current[next]?.focus();
    }
  }

  return <div className="relative max-w-full" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} id={`${id}-trigger`} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
      className="btn btn-primary btn-everyday btn-welcome-share h-11 min-h-11 gap-2 !rounded-none !px-3"
      onClick={() => open ? close() : show(selected)}
      onKeyDown={event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        show(event.key === "ArrowDown" ? 0 : options.length - 1);
      }}>
      {de ? "Sortieren nach:" : "Sort by:"} {options[selected].label}
      <svg aria-hidden="true" viewBox="0 0 9 6" width="12" height="8" className="shrink-0" fill="currentColor" shapeRendering="crispEdges">
        <path d="M0 0h9v2H7v2H5v2H4V4H2V2H0z" />
      </svg>
    </button>
    {open && <div id={id} role="menu" aria-labelledby={`${id}-trigger`}
      className="absolute right-0 top-full z-30 mt-1 min-w-full border border-petrol bg-paper p-0.5 shadow-[2px_2px_0_var(--color-line-strong)]">
      {options.map((option, index) => <button key={option.value} ref={element => { items.current[index] = element; }}
        type="button" role="menuitemradio" aria-checked={selected === index} tabIndex={-1}
        className="retro block min-h-11 w-full whitespace-nowrap px-3 text-left text-lg leading-none text-petrol hover:bg-petrol-tint focus-visible:outline focus-visible:outline-offset-[-2px] focus-visible:outline-petrol aria-checked:bg-[#A7CCC2]"
        onKeyDown={event => menuKeys(event, index)}
        onClick={() => {
          close();
          if (selected !== index) router.push(option.href, { scroll: false });
        }}>
        {option.label}
      </button>)}
    </div>}
  </div>;
}
