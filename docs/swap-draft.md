# Home swaps

## What it does

1. **Offer a swap when posting a search.** The "Post a home search" form has a new optional section, *Swap*. Ticking "I’m open to a home swap" shows a picker with the member's own **published** places. With no published place, it links to "Offer a home" instead. The preview step shows the chosen place.
2. **"Swap possible" on results.** Approved members can filter for listings whose host is open to a swap. A host can opt in directly on a home offer and enter a destination. The same label applies when the host links the listing in an active home search.
3. **"Fits both ways".** If the signed-in member has an active search offering a swap, the results page puts listings in a section at the top when:
   - the listing's host has an active search that offers **this listing** as their swap,
   - that search is for a city within 25 km of the member's offered place (the same radius a posted search uses), and
   - the two swap date ranges and the current search share at least one night.

   Each card gets a one-line reason, e.g. "Ben is looking for a place in Hamburg, 5 Jan – 25 Jan 2027. Your place is there." Those listings are not repeated further down.

Contact uses the existing flows. There are no payments and nothing is booked.

## Data

- Migration `drizzle/migrations/0022_swap_draft.sql` (additive): `housing_requests.swap_listing_id integer NULL REFERENCES listings(id) ON DELETE SET NULL`, plus a partial index.
- Migration `drizzle/migrations/0023_listing_swap_destination.sql` adds nullable `listings.swap_destination`.
- Saving or editing a search checks that the swap listing is the seeker's own and published. Otherwise the API returns 400 ("Pick one of your own published places for the swap.").

## Code

- `src/lib/swap.ts`: pure matching (`findBothWays`, `rangesOverlap`, `distanceM`) and three one-query loaders.
- `src/lib/__tests__/swap.test.ts`: tests for the matching rules.
- `src/components/request-form.tsx`: the Swap section and the preview row.
- `src/components/listing-card.tsx`: the label and the reason line.
- `src/app/search/page.tsx`: the top section.
- `scripts/seed-swap-draft.ts`: local test data. It is re-runnable and refuses non-local databases.

## Privacy

- Approved members can see swap dates on the search detail and reciprocal-match result.
- The Telegram **People looking** topic receives the requested dates and **Swap possible**. The member's note stays on the members-only site.
- Each new offer or home search has one date range. Different dates require a new post. Existing offers with multiple ranges can keep them when edited.

## Open questions

- Should "Fits both ways" also count hosts who *haven't* ticked swap but are searching in your city? The draft says no, to avoid suggesting swaps nobody offered.
- Is a member's own offered place showing "Swap possible" in their own results useful, or should it be hidden?
- Pricing: should swap listings show prices at all, or "Swap, or €X"?
- Limits: a swap listing must stay published. If the host unpublishes it, the search keeps the link but stops matching. Should it be cleared, or should the seeker be told?

## Local-only side change

Use `DATABASE_POOL_MAX=1` in the local PGlite preview. The PGlite test database mixed up queries arriving on parallel connections ("bind message supplies 5 parameters…"). One connection avoids that. The production database client does not use this variable.
