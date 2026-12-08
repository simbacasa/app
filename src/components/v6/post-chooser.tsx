"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { StepBar } from "./post-steps";
import { MAX_ACTIVE_LISTINGS } from "@/lib/listing-rules";
import { MAX_ACTIVE_SEARCHES } from "@/lib/request-rules";

/** Stage 1: offer or search. Same size, same place: neither ranks higher. */
export function PostChooser({ full = { offer: false, search: false } }: {
  /** Which kinds are already at the member's limit, so the choice says so up front. */
  full?: { offer: boolean; search: boolean };
}) {
  const router = useRouter();
  // Nothing preselected: Continue must never quietly pick "offer" for someone looking.
  const [kind, setKind] = useState<"offer" | "search" | null>(null);
  const options: ["offer" | "search", string, string][] = [
    ["offer", "I have a home to share.", "A room, a flat or a place that's free for a while."],
    ["search", "I'm looking for a home.", "Somewhere to stay, for a little while or longer. Approved members can see your search."],
  ];
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (kind) router.push(kind === "offer" ? "/new" : "/requests/new"); }}>
      <StepBar step={1} back="/" />
      <h1 className="v6-h1">Create a Post</h1>
      <fieldset className="mt-4">
        <legend className="sr-only">Post type</legend>
        {options.map(([value, title, hint]) => (
          <label key={value} className="flex cursor-pointer items-start gap-3 border-b border-[#E8E1D6] py-5">
            <input type="radio" name="kind" value={value} checked={kind === value}
                   onChange={() => setKind(value)} className="mt-1 size-5 shrink-0" />
            <span>
              <span className="block text-[1.0625rem] font-medium">{title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{hint}</span>
              {full[value] && (
                <span className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
                  <span className="retro text-[1.125rem] leading-none text-petrol">
                    {value === "offer" ? `${MAX_ACTIVE_LISTINGS}/${MAX_ACTIVE_LISTINGS} HOMES UP` : `${MAX_ACTIVE_SEARCHES}/${MAX_ACTIVE_SEARCHES} SEARCHES UP`}
                  </span>
                  <span>
                    {value === "offer" ? "Mark one as taken in " : "Close one in "}
                    <Link href="/my-listings" className="v6-link">My Posts</Link>
                    {value === "offer" ? " to share another." : " to post another."}
                  </span>
                </span>
              )}
            </span>
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={!kind} className="btn btn-primary mt-6 w-full !min-h-12">Continue</button>
    </form>
  );
}
