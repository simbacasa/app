"use client";

import { explorePublishingCopy } from "@/lib/explore-copy";

import Link from "next/link";
import { useState } from "react";
import { PublishingQuickStart } from "../publishing-quick-start";
import { BackLink } from "./back-link";
import { MAX_ACTIVE_LISTINGS } from "@/lib/listing-rules";
import { MAX_ACTIVE_SEARCHES } from "@/lib/request-rules";

/** Stage 1: offer or search. Same size, same place: neither ranks higher. */
export function PostChooser({ full = { offer: false, search: false } }: {
  /** Which kinds are already at the member's limit, so the choice says so up front. */
  full?: { offer: boolean; search: boolean };
}) {
  // Nothing preselected: Continue must never quietly pick "offer" for someone looking.
  const [kind, setKind] = useState<"offer" | "search" | null>(null);
  const options: ["offer" | "search", string, string][] = [
    ["offer", "I have a home to share.", "A room, a flat or a place that's free for a while."],
    ["search", explorePublishingCopy.en.search, "Somewhere to stay, for a little while or longer. Visitors can browse your search basics."],
  ];
  return (
    <div>
      <div className="mb-6"><BackLink href="/" /></div>
      <h1 className="v6-h1">Create a Post</h1>
      <fieldset className="mt-6 space-y-3">
        <legend className="sr-only">Post type</legend>
        {options.map(([value, title, hint]) => (
          <div key={value}>
            <label className={`btn !block !p-4 !text-left focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petrol ${kind === value ? "btn-primary" : "btn-secondary"}`}>
              <input type="radio" name="kind" value={value} checked={kind === value}
                     onChange={() => setKind(value)} className="sr-only" />
              <span className="flex items-start gap-3">
                <span aria-hidden className={`mt-1 grid size-3.5 shrink-0 place-items-center border ${kind === value ? "border-gold bg-gold text-petrol-deep" : "border-current"}`}>
                  {kind === value && (
                    <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="m2 6 2.5 2.5L10 3" />
                    </svg>
                  )}
                </span>
                <span>
                  <span className="block text-[1.0625rem] font-medium">{title}</span>
                  <span className={`mt-1 block text-sm font-normal leading-relaxed ${kind === value ? "text-white" : "text-ink-muted"}`}>{hint}</span>
                </span>
              </span>
            </label>
            {full[value] && (
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 px-4 text-sm text-ink">
                <span className="retro text-[1.125rem] leading-none text-petrol">
                  {value === "offer" ? `${MAX_ACTIVE_LISTINGS}/${MAX_ACTIVE_LISTINGS} HOMES UP` : `${MAX_ACTIVE_SEARCHES}/${MAX_ACTIVE_SEARCHES} SEARCHES UP`}
                </span>
                <span>
                  {value === "offer" ? "Mark one as taken in " : "Close one in "}
                  <Link href="/my-listings" className="v6-link">My Posts</Link>
                  {value === "offer" ? " to share another." : " to post another."}
                </span>
              </div>
            )}
          </div>
        ))}
      </fieldset>
      {kind ? <PublishingQuickStart key={kind} kind={kind} className="btn btn-primary mt-6 w-full !min-h-12">Continue</PublishingQuickStart>
        : <button type="button" disabled className="btn btn-primary mt-6 w-full !min-h-12">Continue</button>}
    </div>
  );
}
