<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

Before adding a rule, limit, expiry, safeguard or access level, read docs/DECISIONS.md: we keep as few rules as we can.

## Reversing collaborator changes

Before reverting or overriding a change made by Ezequiel or Boris, explain to Boris what changed and why the proposed work would reverse it. Wait for Boris's explicit confirmation before making that edit. If you find a conflicting change and cannot establish who made it, flag the uncertainty and ask Boris before overriding it.

## Launch language

Write general SimbaCasa UI and standard notifications in English unless a
task explicitly says otherwise. Do not require German translations for new
components or add partial translations, interface language controls or
localisation infrastructure during unrelated work. Preserve existing
localisation infrastructure and all existing English/German legal content
and approved wording. Keep member-written posts in their original language.
See [V1.0 platform language](docs/DECISIONS.md#platform-language-for-v10).

## Member-facing copy

Use natural British English. Keep the tone warm, human and welcoming. Be clear
and concise, with a little playfulness where it fits. Avoid corporate language,
generic marketing phrases and unnecessary explanations.

Use short sentences and natural punctuation. Avoid em dashes, en dashes and
Oxford commas in editorial and interface copy. Rephrase lists and clauses that
would otherwise need an awkward comma before “and”.

Apply this to web pages, onboarding, dialogs, forms, confirmations, Telegram
notifications, emails, errors and social metadata. Preserve approved wording
where possible and keep the legal meaning of Terms and privacy documents.
Preserve punctuation in technical identifiers, numeric ranges and member-written
content.
