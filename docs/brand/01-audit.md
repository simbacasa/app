# Warm Web — Step 1: audit

What exists in `simbacasa/app` on 6 Dec 2026, before the brand work on this branch.

## Product and architecture (preserve)

- Next.js 16 App Router, Tailwind v4 (tokens in `src/app/globals.css` `@theme`), no component library.
- Neon Postgres + PostGIS via Drizzle, R2 photos, better-auth Telegram sign-in, MapLibre maps.
- Journeys that work today: search by exact dates with **near misses** (the core idea), listing detail,
  contact reveal (hand-off to Telegram), post a place (`/new`), post a search (`/requests/new`),
  my posts, member profiles with reviews, join with invite links + admin approval, ID check (`/verify`),
  admin queue, stays and reviews, Fair Rent Pledge on listings, reports.
- None of this logic is touched by the brand work. Changes are presentation only, plus two read-only
  fields passed through to the UI (`createdAt` on search results, the host's ID-check status on a listing).

## Brand assets found

| Asset | State |
|---|---|
| Lion logo | `brand/simba-logo-source.png`, 1269×1240 **raster only**, gold mark on petrol. No vector (SVG/AI/PDF) original in the repo. |
| Icons | Favicon, app icons and the 96px header mark, generated from the PNG by `scripts/make-icons.sh`. |
| Colours | Petrol `#014e4b` and gold `#fda62f` (1 step off the brief's `#014E4C` / `#FDA52F`). Neutral greys, a purple for FLINTA, a red for delete, a dark ochre for "maybe" dates. |
| Typography | **System font stack only.** Fraunces, Inter and VT323 are not loaded anywhere in the codebase. |
| Wordmark | None. "SimbaCasa" is set in the system font beside the mark. |
| Photography | 30 Unsplash sample listings (see `brand/sample-photos.md`). No campaign, community or people photography. |

## Gaps against the brief (flagged, not invented)

1. **Vector logo is missing.** Everything here derives from the PNG. Monochrome versions are made by masking the PNG, not by redrawing. Please add the original SVG/AI if it exists.
2. **The three typefaces were not in use.** Loaded on this branch via `next/font` (self-hosted, no Google requests from browsers).
3. **No membership payments exist.** No payment provider, table or flow. The membership screen on this branch is a **visual preview** with no backend and says so.
4. **The First Pride doesn't exist in data.** No founding-host flag or numbering. Campaign page and cards are design proposals with sample numbers.
5. **Seekers' posts are private.** `/requests/[id]` is visible to its author only; hosts can't browse people looking for homes yet. The equal-status card system is designed and used where requests already appear; a public "people looking" feed needs a product decision (privacy) before it is built.
6. **No About page, no 404 page.** Both added as content pages.
7. **Fair price reporting** exists only as the generic "Report this listing". Copy now invites price reports through the same flow; no new report type.
8. **Identity verification ≠ community approval.** Both exist and are separate (admin approves membership; admin checks ID before publishing). The new copy keeps them apart.

## Preserve / refine / rework

- **Preserve:** all logic, routes, forms, near-miss model, privacy rules (basics-only for non-members), 44px touch targets, iPhone field fixes, the map.
- **Refine:** colour tokens (exact brief values, legacy names kept as aliases so nothing breaks), radii (12px cards → 4–6px), white-on-gold header button (≈2:1 contrast) → ink on gold, grey text that failed AA on off-white.
- **Rework visually:** homepage, listing card, listing detail, member profile, verify, join, post chooser, empty states, header/footer.
