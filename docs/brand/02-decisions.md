# Warm Web — design decisions

Review live at **/brand-lab** on the branch preview, then walk through `/`, `/about`,
`/first-pride`, `/membership`, a listing, a member profile, `/verify` and any missing page (404).

Legend: **Established** = fixed by the brief, applied as-is. **Proposal** = new creative work,
open to change. **Explore** = needs a decision or more work before it's real.

## What changed, and why

| Area | Change | Why | Status |
|---|---|---|---|
| Colours | Exact brief values as tokens; legacy names aliased | One source of truth, no page rewrites | Established |
| Contrast | Grey text → ink-muted (5.2:1); gold buttons get ink text (8:1, was 2:1 white) | WCAG AA | Established |
| Type | Fraunces / Inter / VT323 loaded via `next/font`; fluid scale tokens (`text-hero` … `text-retro`) | Fonts were never loaded before | Established |
| Shape | Radii 2–6px, square tags instead of pills, borders over shadows | Brief §11, §21: editorial, not SaaS | Proposal |
| Logo | Original PNG, recoloured only through an alpha mask; usage rules in Brand Lab | Never redraw the mark | Established |
| Lock-up | Mark + "Simba*Casa*" typeset in Fraunces | Typography, not a new logo; swap if a wordmark exists | Proposal |
| Sun-ray device | 20 rays, 18°, tapered, 0.91 ratio, from the logo's geometry | Recognisable without the logo | Proposal |
| Pixel lion | 27×27 reading of the rays; loading, empty, 404 | Secondary, never a character | Proposal |
| Snapshot stamp | VT323 `'YY MM DD` on listing photos = **publication date** | Analogue warmth without lying about capture date | Proposal |
| Stickers | Trust / Recognition / Editorial families | "Fair is fair" never on a listing: nothing certifies prices | Proposal |
| Happy pop-up | Petrol title bar, printed offset edge, no bevels; only for good news | Retro as a reward, never in errors | Proposal |
| Cards | Listing card and new home-search card share frame, slot, sizes, marks | Equal status for hosts and seekers | Proposal |
| Trust marks | "ID checked" (host's real `id_check_status`), "Approved member", "Fair Rent Pledge" | Small, factual, never implies reliability | Historical proposal |
| Homepage | Petrol hero, two equal doors, real recent homes as prints, promises, 17,000 origin, First Pride | Brief §13 | Proposal |
| Voice | Say hello, Introduce yourself, Nothing here just yet, Wrong door. It happens. | Brief §18 | Proposal |

## Functionality

No logic, routes, schema or integrations changed. Two read-only fields are passed to the UI:
`createdAt` on search results and the host's ID-check status on a listing (both existing columns).
`src/lib/showcase.ts` reads the newest published homes (public basics only) and returns `[]` without a database.

## Needs a decision or more work

1. **Vector logo.** Only `brand/simba-logo-source.png` exists.
2. **Membership payments.** `/membership` is a marked preview; the button does nothing. Renewal copy is proposed.
3. **The First Pride.** Offer copy from the brief is on the homepage and `/first-pride` (with "terms to be confirmed"). Numbering and lasting recognition aren't in the data.
4. **Hosts discovering seekers.** Searches are private today. The card is ready; visibility is a privacy call.
5. **Fair-price reports.** Use the existing report flow; a dedicated reason would help moderation.
6. **Photography.** No campaign or people photos yet; Brand Lab and social templates use listing photos or labelled placeholders.
7. **FLINTA purple** is kept as a functional marker; confirm it should stay outside the brand palette.
8. **Header alternative** (off-white) and other A/B options are in Brand Lab §12.
