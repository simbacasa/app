# Home swap: local draft

**Status:** local draft on Boris's Mac only (branch `local/swap-draft`). Not approved, not pushed. Needs a decision before it goes anywhere near PR #2.

## What it does

1. **Offer a swap when posting a search.** The "Post a home search" form has a new optional section, *Swap*. Ticking "I can offer my own place as a swap" shows a picker with the member's own **published** places. With no published place, it links to "Offer a home" instead. The preview step shows the chosen place.
2. **"Swap possible" on results.** A listing gets a small petrol label "⇄ Swap possible" in its facts line when its host has an active search (open, check-out not passed) that offers this exact listing as their swap.
3. **"Fits both ways".** If the signed-in member has an active search offering a swap, the results page puts listings in a section at the top when:
   - the listing's host has an active search that offers **this listing** as their swap,
   - that search is for a city within 25 km of the member's offered place (the same radius a posted search uses), and
   - its dates share at least one night with the dates being searched.

   Each card gets a one-line reason, e.g. "Ben is looking for a place in Hamburg, 5 Jan – 25 Jan 2027. Your place is there." Those listings are not repeated further down.

Contact uses the existing flows. There are no payments and nothing is booked.

## Data

- Migration `drizzle/migrations/0016_swap_draft.sql` (additive): `housing_requests.swap_listing_id integer NULL REFERENCES listings(id) ON DELETE SET NULL`, plus a partial index.
- Saving or editing a search checks that the swap listing is the seeker's own and published. Otherwise the API returns 400 ("Pick one of your own published places for the swap.").

## Code

- `src/lib/swap.ts`: pure matching (`findBothWays`, `rangesOverlap`, `distanceM`) and three one-query loaders.
- `src/lib/__tests__/swap.test.ts`: 13 tests for the matching rules.
- `src/components/request-form.tsx`: the Swap section and the preview row.
- `src/components/listing-card.tsx`: the label and the reason line.
- `src/app/search/page.tsx`: the top section.
- `scripts/seed-swap-draft.ts`: local test data. It is re-runnable and refuses non-local databases.

## Privacy

- All of this shows only to **approved members**, like host names on results.
- The reason line reveals the host's first name, their search city and dates. Approved members can already see published searches, so this exposes nothing new. It is still worth a look: it puts "Ben is away 5–25 Jan" next to Ben's flat. If that feels like too much, the line could drop the dates ("…looking for a place in Hamburg at the same time").

## Open questions

- Should "Fits both ways" also count hosts who *haven't* ticked swap but are searching in your city? The draft says no, to avoid suggesting swaps nobody offered.
- Swaps usually mean simultaneous dates. The draft only needs one shared night. Should it require more overlap?
- Is a member's own offered place showing "Swap possible" in their own results useful, or should it be hidden?
- Pricing: should swap listings show prices at all, or "Swap, or €X"?
- Telegram post for a search: should it mention the swap?
- Limits: a swap listing must stay published. If the host unpublishes it, the search keeps the link but stops matching. Should it be cleared, or should the seeker be told?

## Local-only side change

`src/db/index.ts` reads `DATABASE_POOL_MAX` (set to 1 in `.env.local`). The PGlite test database mixed up queries arriving on parallel connections ("bind message supplies 5 parameters…"). One connection avoids that. Production is unaffected unless the variable is set.
