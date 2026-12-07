# SimbaCasa V3 — implementation brief

Implement the approved Warm Web art direction in the existing separate design branch. Read BRAND-GUIDELINES.md and inspect both PNG references in assets before coding. These are the primary visual references, superseding the art direction of Iterations 01 and 02 where they differ. Preserve useful existing components and functionality. Do not merge or deploy.

## Implementation sequence
1. Audit routes, components, tokens, fonts, logo assets, data visibility, and existing tests. Record discrepancies before changing anything.
2. Implement the desktop homepage following desktop-reference.png: petrol navigation, cream canvas, large expressive headline, two clear actions, photo collage on the right, compact trust row, and community noticeboard below. Keep the approved composition rather than replacing it with a generic SaaS hero.
3. Implement a responsive mobile homepage inspired by mobile-reference.png: petrol hero, stacked readable headline and copy, compact analogue photo composition, two equally accessible actions, and cream noticeboard. Do not reproduce phone status bars. Keep actions accessible early in the viewport. Use CSS layouts rather than embedding the screenshot.
4. Extend the system to offers, searches, listing detail, member profiles, onboarding, verification, membership, About, First Pride, empty/loading/success states, and 404. Keep transactional screens restrained. Build reusable tokens and components, not page-specific duplication.
5. Create or update /brand-lab with the reference images, typography, palette, photo treatments, stickers, sun-ray registers, pixel icons, retro success dialog, sample listing cards, First Pride ticket/pass and six social templates. Keep earlier iterations available.
6. Run existing tests, lint, typecheck and build. Inspect actual browser screenshots at 390, 768 and 1440 px, keyboard navigation, contrast, reduced motion and overflow. Export screenshots without stretching. Commit stages separately and report changes, tests and unresolved issues.

## Non-negotiables
- Exact original lion geometry. Use existing original SVG if available; otherwise supplied raster, not an AI redraw. Any extracted/vector version requires visual comparison and approval. Preserve existing wordmark if one exists.
- Fixed palette and Fraunces / Inter / VT323. No new fonts or colours without approval. Use gold sparingly, never gold text on white.
- Reference photos are generated concept imagery, not actual members or listings. Source licensed sample photos locally for development, clearly label them; obtain consent for real community photography. Do not crop photos out of the mockups for production or add fake verification claims.
- No fake live listings, membership counts, verification results or founding-host numbers. Do not expose private searches or contact details. If searches are not visible to hosts, show an explicitly labelled demo in Brand Lab only and use truthful live homepage copy.
- Preserve authentication, admin approval, ID checks, privacy, database, payments and business rules. Do not implement new eligibility, payment or reward logic without explicit approval.
- Retro dialogs are for genuine positive events only, not a blocking homepage overlay. The reference popup is a decorative concept, not evidence that the visitor is verified.
- Keep both find and share paths prominent. Do not invent navigation routes; map labels to existing routes or flag gaps.

Deliver working code in the branch, not merely a written proposal. Stop before merging or deployment. Ask for approval on unresolved product decisions, not on routine styling choices.
