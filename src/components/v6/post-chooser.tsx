"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StepBar } from "./post-steps";

/** Stage 1: offer or search. Same size, same place: neither ranks higher. */
export function PostChooser() {
  const router = useRouter();
  const [kind, setKind] = useState<"offer" | "search">("offer");
  const options: [typeof kind, string, string][] = [
    ["offer", "I have a home to share.", "A room, a flat or a place that's free for a while."],
    ["search", "I'm looking for a home.", "Somewhere to stay, for a little while or longer. Approved members can see your search."],
  ];
  return (
    <form onSubmit={(e) => { e.preventDefault(); router.push(kind === "offer" ? "/new" : "/requests/new"); }}>
      <StepBar step={1} back="/" />
      <h1 className="v6-h1">What brings you here today?</h1>
      <fieldset className="mt-4">
        <legend className="sr-only">What would you like to post?</legend>
        {options.map(([value, title, hint]) => (
          <label key={value} className="flex cursor-pointer items-start gap-3 border-b border-[#E8E1D6] py-5">
            <input type="radio" name="kind" value={value} checked={kind === value}
                   onChange={() => setKind(value)} className="mt-1 size-5 shrink-0" />
            <span>
              <span className="block text-[1.0625rem] font-medium">{title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="mt-4 text-sm text-ink-muted">
        Hosts and seekers post the same way, with the same rules. You can do both.
      </p>
      <button type="submit" className="btn btn-primary mt-6 w-full !min-h-12">Continue</button>
    </form>
  );
}
