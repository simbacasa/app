# SimbaCasa V6 — The Neighbourhood Edit
Approved creative direction · implementation specification

## Brand foundation
A verified, member-to-member home-sharing community rooted in Berlin and grown from a Telegram group of approximately 17,000 people. Rooms, flatshares and sublets; hosts and seekers belong equally. Positioning: A more human way to find home. Homepage: Find your people. Find your place. Tagline: Feeling home, wherever you are. Trust pillars: verified people, fair prices, shared homes. Voice: warm, direct, everyday, inclusive, quietly witty; never imply verification guarantees safety.

## Visual system
Use the original lion geometry, not a redraw or mascot. Prefer the existing approved transparent/vector asset; supplied original raster is the fallback. V6 uses a circular crop, not a new logo. The lion always sits in its round green seal: never in a square and never gold alone on a light background. Only phone app icons are green to the edge, because the phone cuts the shape itself. Preserve the existing wordmark. Palette: petrol #014E4C; gold #FDA52F; canvas #FAF6EF; ink #102624; muted #5B6B69; petrol tint #E6EFEE; gold tint #FFF1DC; line #DED8CC. Petrol is functional; gold is an occasional accent (roughly 10% maximum on ordinary screens, not a literal quota for campaign artwork). Never use gold text on white. Use dark ink on gold. Normalize incidental prototype CSS colours to these tokens.
### Typography

SimbaCasa uses the self-hosted Podkova, Inter and VT323 families in both English and German. Use shared roles from `src/app/globals.css`.

| Role | Family | Shared style |
| --- | --- | --- |
| Editorial hero | Podkova regular | `.v6-display` scales from 34 to 60 px |
| Page title | Podkova regular | `.v6-h1` scales from 30 to 40 px |
| Section heading | Podkova regular | `.v6-h2` scales from 24 to 28 px |
| Compact heading and dialog content heading | Podkova regular | `.v6-h3` scales from 20 to 22 px |
| Retro window title | VT323 regular | `WindowTitleBar` uses the 20 px window role |
| Buttons, navigation, tabs and category selectors | VT323 regular | Shared action styles use 20 px, 18 px for compact controls and 16 px for taskbar labels |
| Short things to tap: dropdown lists, city suggestions, filter choices and links on their own line | VT323 regular | 20 px in lists, 18 px for filter choices and links (`v6-link action-text`). Links inside a sentence, legal links, street addresses, prices, dates, home titles and typed text stay in Inter or Podkova |
| Form labels and legends | Inter medium | `.label` uses 13 px with 1.4 line height |
| Fields and dropdown values | Inter regular | `.field` and `RetroDropdown` use 16 px with 1.4 line height |
| Body, descriptions, validation and contractual copy | Inter regular | Inherit the body role. Shared notices and validation use 14 px with 1.45 line height. Legal and contractual prose stays sans-serif. |

Tick boxes and single choices: short ones are framed (`SearchFilter`, with `radioName` for one of several). Agreements and legal sentences stay plain text beside a tick box. Every tick box is drawn by us in `globals.css`, never by the browser.

Podkova replaced Fraunces in January 2027. Don't bring Fraunces back in new work.

- Use Podkova for headlines and subheadlines only. Inter stays for reading and VT323 for the pixel parts.
- Podkova is drawn small, so it is shown at 112%. The website does this once in `src/app/layout.tsx` (`size-adjust`), and the file for PDFs and share pictures is already enlarged. Don't enlarge it again in a component.
- Podkova has no italic. Keep headlines upright.
- Emails name Podkova first, but most email apps show Georgia instead.

Keep window titles in the title bar and use the heading hierarchy inside the window. Contact uses the compact serif heading, the standard field and label styles and the existing pixel Send message action. Keep field text at 16 px for touch editing and reuse the existing focus and target-size rules.

Preserve lettering in approved artwork, profile stickers, editorial listing spreads, monetary display and guide illustrations. Treat their typography as part of the composition. Use the same shared roles for translated text and allow wrapping where the copy is longer.

### Line breaks in headlines

Headlines and subheadlines break where you would pause when reading aloud: "Share a home / with care.", never "Share a home with / care." Body text wraps normally.

- The shared heading styles already balance their lines (`text-wrap: balance`).
- Never end a line on a small word such as "a", "the", "of", "with" or "no". Tie it to the next word with `&nbsp;`. For titles members write, use `keepTogether()` from `src/lib/keep-together.ts`.
- Don't use a fixed `<br>` for this. It breaks in the wrong place on other screen sizes.
- Check new headlines at 320, 360, 390 and 430 px.

### Titles on cards

The title of a home or search on a card has two lines at most, on phones and computers, then "…". Some small cards only have room for one. Titles on cards fill each line like text, without special breaks. Only a single short word is kept from standing alone on the last line (`text-wrap: pretty` in `public-card-title`, `listing-preview-title`). The pause rule above is for headlines, including the title on a post's own page, which always shows in full.

### Post category accents

**Teal means action. Blue and apricot identify categories. Cream means neutral or unselected.**

| Role | Colour | Examples |
| --- | --- | --- |
| Primary actions and general controls | Signature teal `#A8CCC2` | Find a home, Share a home, Explore homes, Post your search, publishing and saving |
| Home Offer category | Pastel blue `#B1CEDD` | Selected Home Offers tab, the Home Offer publishing choice, the selected Sharing a home guide card |
| Home Seeker category | Warm apricot `#E7C3A8` | Selected Home Seekers tab, the Home Seeker publishing choice, the selected Looking for a home guide card |
| Category and action ink | Dark teal `#064D4C` | Text, borders, icons and focus outlines |
| Neutral and unselected | Existing cream | Secondary actions and inactive category tabs |

Use teal for the actions inside the homepage dialogues. Reserve category choice colours for controls that explicitly select a post type or a guide role. Active category tabs keep their underline and semantic selection state. Keep keyboard focus visible and retain the established secondary, disabled and destructive hierarchy.

Category accents can identify a post in sharing images, public previews and category-specific emails. Profile stickers, artwork and functional status colours retain their established palettes.

The shared tokens are in [post-category-colours.ts](../../../src/lib/post-category-colours.ts). Use `--signature-teal` for primary actions and `data-post-accent="offer"` or `data-post-accent="search"` on category selectors, choices and identifiers.

## Art direction
Independent neighbourhood publication meets sleek mobile utility. Off-white dominates. Asymmetry and authentic photography bring warmth; no ornamental gradient, gratuitous shadows, repetitive cards, diagonal arrows for internal navigation, ubiquitous rules, pill badges or oversized paired buttons. Use whitespace and typography to group information. Keep retro decoration out of transactional forms and errors. Minimal off-white footer with necessary legal and navigation links; compact or omit marketing footer on signed-in task screens without removing access to legal links.
Simba Snapshot: candid analogue-style photographs, real homes and everyday people; no filters or fake date stamps on actual listing photos. Simba Stamp: occasional printed gold accent, e.g. Room for one more; not a substitute for factual verification. Simba Moment: restrained Win95-inspired window for genuine positive milestones, accessible and dismissible. First Pride: existing ticket artwork can remain as a campaign-specific expression. Social: alternate full-bleed photography, minimal type, community noticeboard, retro announcements and campaign artwork; avoid repeating one template. Obtain permission for member images; label all demo imagery.

## Mobile product
V6 HTML is the primary composition reference, not production code. Start at 390px, support 320–480px and safe-area insets. Keep Home, Explore, Post and Profile accessible via compact bottom navigation on signed-in mobile; map to existing routes and retain access to My posts and account actions. Use semantic icons and labels, active state, keyboard focus. On desktop use existing navigation and adapt to available space; do not stretch the 480px prototype or blindly reproduce old layouts.
Home: light editorial header, regular serif two-line headline, one candid photo with small asymmetric stamp, concise description, signature teal Find a home and Share a home actions. Both paths easy to find. Noticeboard shows actual permitted content or truthful empty state. Community origin and 17,000 historical group size, not a live verified member count. No decorative full-width petrol footer.
Explore: compact editable location/date/guest summary, accessible filters, photo-led listings, clear total estimate and period, host and ID status. Preserve existing exact/near-match algorithm, reasons and pagination; distinguish uncertain dates. Keep map/list toggle mobile and usable split map desktop. Never claim a match when dates are uncertain. Missing photos use quiet placeholder. Preserve privacy for signed-out users.
Listing: photo gallery, title, dates, price units and estimate, host link, description, amenities, availability calendar, location and fair-price report. Clear contact action, subject to existing permissions. Do not expose precise address without authorization. Map fallback must be honest; do not show misleading blank pins or inconsistent prices. No booking/payment claims.
Home Offer photographs use one shared uploader in publishing and photo management. On desktop with a fine pointer, use a compact cream drop area with a dashed dark teal border, the pixel photography icon and a signature teal chooser. Highlight image drags in teal. On touchscreens, show gallery and camera actions with a two-column grid at phone widths. Preserve the keyboard reorder arrows, cover controls and visible mobile Save action. The editorial title is Podkova, guidance is Inter and choose and capture buttons use VT323.

The selected cover stays first. Use **Make cover photo** to change it. Other photographs can be reordered by dragging or using the arrows. The touch drag handle keeps normal scrolling available elsewhere on the card. Show **Adjust framing** on the cover only and preview the 4:3 listing crop. Keep each photograph's framing if it moves out of the cover slot. Removing the cover promotes the next photograph.


Profile: same structure for hosts and seekers, photo or initial, name, intro, factual approval/ID status, member history, reviews and permitted posts. Keep verification explanation available but secondary. Never fabricate reviews or biographies.
Post: three-stage visual flow (choose offer/search, enter details, preview). Preserve all existing fields, photos, pricing units, date flexibility, validation, draft/edit and publishing gates. The simplified prototype form is not a replacement schema. Preserve input on back, validate date ordering, distinguish preview from published success. Do not make a new payment or verification flow without approval.
Join/verification: welcoming, plain language, visible progress, clear upload/error states, accurate explanation of data handling verified against implementation. Membership: annual pay-what-you-want planned minimum €10, suggested €25, extra €50; same membership regardless of amount. Browsing/contact access according to existing rules; publishing requires applicable membership, approval and ID check. Do not activate payments or renewals without approval. First Pride: planned three free months for first 100 hosts; eligibility, numbering and renewal details require confirmation. Do not fake claims or availability.
States: quiet loading, truthful empty, plain actionable errors, accessible success; reduced motion. Keep 404 friendly and useful. About retains origin, values and lion story, in lighter editorial composition.

## Open decisions and QA
Private searches remain private unless explicitly approved otherwise. Confirm exact approval/verification gates, membership/payment/renewal, First Pride eligibility, photo retention and future credits before changing logic. Verify map tiles, price consistency, access control, real data, keyboard, screen reader, contrast, safe-area, overflow, reduced motion and responsive screenshots at 320/390/768/1440px. V6 has sample data, placeholder listing images, external fonts and incomplete flows; no browser/backend validation is implied. Community image is a concept reference, not cleared production photography. Desktop, membership and verification layouts are implementation proposals, not approved pixel-perfect V6 screens.

### Homepage and Explore

The homepage welcomes people with two equal actions. Find a home opens a choice between exploring available homes and publishing a home search. Both paths use the existing access checks. Signed-out visitors see the full community introduction without posts. A valid session for a non-banned account is required to fetch and render the homepage Noticeboard. Signed-in applicants can see the anonymous preview, while admitted members see the existing permitted member details. The footer and navigation retain access to About and the House Rules.

The Noticeboard previews the three newest eligible offers and searches, each with a single photograph or the existing profile placeholder. The two rows swipe horizontally on compact screens and display three columns on larger screens. Each card is one link to its detail page. Names, member photos and verification remain subject to the existing visibility rules. Explore retains city and date selection, filters, sorting, matching, galleries and contextual publishing. The same card typography pairs deep petrol home titles with muted terracotta names.

### Little lion profile portraits

The seven 32×32 PNGs are drawn as original flat-colour pixel sprites by `scripts/draw-lion-avatars.py`. The user-supplied SimbaCasa reference informed the proportions, palette and accessories. The sprites were drawn from geometric primitives without copied pixels, third-party artwork or generative image assets. No third-party artwork licence is included or required for the new sprite files. The collection is intended for SimbaCasa’s commercial use subject to the project’s ownership terms and approval of the user-supplied reference. No separate licence grant is inferred for that reference.

The collection is enabled for local development review only. The profile stores a fixed lion asset path in the existing portrait field. Existing personal-photo URLs remain valid. A skipped picture assigns Classic to new onboarding profiles without a picture. Existing empty profiles display Classic during the preview. The selection does not read or modify identity documents, selfie storage or verification status.

## V1.0 publishing

Share a home and Post your search use the same signature teal primary action with dark teal text, cream secondary actions and the shared retro window. Create post and Review post use the same tab treatment for both categories. The active tab is teal and underlined. Pastel blue and warm apricot identify Home Offers and Home Seekers.

Keep related fields together with consistent label spacing and editorial dividers. Review places the optional public-link setting with visibility guidance. The Home Offer declaration and its guide link share a separate section beneath it.

Successful publishing uses the approved Savanna Island scene. The original sprite pins a house or search postcard and celebrates. It plays once for 4.8 seconds and settles on the final frame. Show the final frame immediately for reduced motion. The primary action opens the post. My Posts is secondary. Both actions are available during playback.

### Pixel icon families

Use illustrated pixel icons for navigation, categories, listing facts and community guidance. Listing information uses the approved location, dates, home type, people and capacity PNGs at 24 × 24 CSS pixels beside their text labels. Keep the approved source art, transparency and proportions.

Use the bed-and-person icon for Home Offer accommodation capacity. It represents the number of people the home can accommodate. Use the two-people icon for existing household members and the number of people in a Home Search. Use the illustrated house for home type.

Use monochrome teal pixel icons for functional controls such as closing a window, expanding a section, filtering and moving between views. Keep existing labels and focus treatment.

Publishing saves drafts automatically and shows the draft status above the main action row in the retro window footer. **Back** stays on the left. The secondary **Save & close** and the primary **Continue** or publish action sit on the right. My Posts shows private drafts in their existing Home Offer or Home Search section, beneath published posts.
