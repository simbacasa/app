"use client";

import { useEffect, useRef, useState } from "react";

export function ExperienceReflection({ text }: { text: string }) {
  const block = useRef<HTMLQuoteElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = block.current;
    if (!element || expanded) return;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [text, expanded]);

  return <>
    <blockquote ref={block} className={`whitespace-pre-wrap font-display leading-normal text-ink-soft ${expanded ? "" : "line-clamp-4"}`}>{text}</blockquote>
    {(overflows || expanded) && <button type="button" aria-expanded={expanded} className="v6-link action-text min-h-9 text-sm"
      onClick={() => setExpanded(value => !value)}>{expanded ? "Read less" : "Read more"}</button>}
  </>;
}
