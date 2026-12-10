<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

Before adding a rule, limit, expiry, safeguard or access level, read docs/DECISIONS.md: we keep as few rules as we can.

## Launch language

Write general SimbaCasa UI and standard notifications in English unless a
task explicitly says otherwise. Do not require German translations for new
components or add partial translations, interface language controls or
localisation infrastructure during unrelated work. Preserve existing
localisation infrastructure and all existing English/German legal content
and approved wording. Keep member-written posts in their original language.
See [V1.0 platform language](docs/DECISIONS.md#platform-language-for-v10).
