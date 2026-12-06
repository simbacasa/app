# Iteration 02: the expressive layer

Review page: `/brand-lab/02`. Iteration 01 stays at `/brand-lab` for comparison.
Nothing in this iteration changes the live product's pages, logic or data.

## What the brief asked for, and where it is

| Brief | In Brand Lab 02 | Code |
|---|---|---|
| Three homepage heroes | §01: A Human Home, B Digital Noticeboard, C Bold Community | `src/components/brand/v2/heroes.tsx` |
| Typography beyond "regular + italic" | §02: oversized word, bold Inter campaign voice, Fraunces 300/400/850, asymmetry, VT323 rules | `.campaign`, `.display-black`, `.display-light` in `globals.css` |
| Sun rays in three registers | §03: expressive, atmospheric, quiet; with photography (portrait as the face) and typography (sun as full stop) | `src/components/brand/v2/rays.tsx` |
| 90s character, curated | §04: contact sheet, prints, early-desktop window, pixel icons, registration numbers, annotations, halftone and grain; a per-hero recipe | `src/components/brand/v2/analog.tsx` |
| Photography | §05: direction, look-for / avoid, labelled Unsplash samples with credits | `src/lib/sample-photos.ts` |
| First Pride cards | §06: A pass, B ticket, C community card; profile card, 9:16 story, print proof, sticker and badge | `src/components/brand/v2/pride-cards.tsx` |
| Header tones | §07: off-white for product pages, petrol for brand pages; phone header with wordmark | `HeaderMock` in `social.tsx` |
| Social variety | §08: photo-led, statement, retro announcement, portrait, sticker-led, noticeboard | `SocialSet` in `social.tsx` |
| Product consistency | §09: table of what pictures show vs. what the product does | page section |

## Decisions taken in this round

- **No new business logic.** Cards, notes and posts use sample names and numbers.
- **Sample photos** are Unsplash (free licence), hot-linked from images.unsplash.com,
  labelled "Sample photo" everywhere, credited in §05, and only used in the Brand Lab.
  Listing photos keep their no-filter rule.
- **Decorative rays never sit under text or buttons.** On phones they move into their own
  band (hero C) or behind photos only (hero A).
- **Copy fix.** Iteration 01 added three lines saying hosts could find seekers
  (homepage hero, empty search, My posts). Searches are private today, so those lines now
  describe what a home search does. Older copy with the same promise predates this work
  and is left alone: `/post` ("hosts can find you"), homepage find section
  ("let hosts know what you need"), `/requests/new` ("hosts can see your profile when they
  reach out").

## Needs a decision

1. **Searches visible to hosts?** Hero B and the noticeboard post depend on it.
2. **The First Pride**: who counts, how numbers are assigned, whether recognition is permanent.
3. **Payments**: "three months on us" has nothing to apply to until payments exist.
4. **"Fair" sticker**: self-declared pledge, moderated mark, or dropped.
5. **Header split and phone menu**: approve, then list which pages are brand pages.
6. **Real photography**: commission or member photo call with consent and releases.
7. **Pick a hero** (or a mix) before anything moves to the live homepage.
