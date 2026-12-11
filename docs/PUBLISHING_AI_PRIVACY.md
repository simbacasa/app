# Publishing AI privacy review

Claude extraction is optional. The publishing form discloses Anthropic
processing before submission. Only an authenticated publisher can call the
extraction route. The model receives the submitted text and a structured
extraction prompt. It has no tools for publishing or reading member records.

The server strips common emails, international phone numbers, labelled local numbers, possible IBANs, links and handles
before sending the text. This is pattern-based and can miss personal data,
including names, exact addresses, and locally formatted phone numbers. The
form asks users to leave out private data. New offers use a confirmed city
and, where available, a neighbourhood. An existing street address stays in
the legacy member-owned record, or in the private address field if the owner
changes the listing to coarse location.

The pasted text stays in the mounted form. The AI endpoint does not store raw
input or log the text, extracted output or credentials. The extraction cache
stores a hash of the redacted input, a member ID, and the validated result for
short-term reuse. The result can still contain personal information. It is
eligible for reuse for one minute, removed on subsequent extraction by that
member once expired, and otherwise removed by the daily job. Deleting the member
removes these rows through the database foreign key. Application errors are
logged by error class. Verify that infrastructure logs and backups follow the
approved retention policy.

When publishing pauses for membership, the existing draft mechanism stores the
structured form fields in browser session storage. The browser removes an
expired draft when it next reads it after 24 hours, or clears it after a
successful publication.

Before enabling for real members, verify the workspace's API data controls and
retention settings for the specific model, endpoint and features. Review the
applicable contract and data-processing terms, subprocessors, international
transfers, deletion handling, and bilingual privacy disclosures with the
responsible privacy reviewer. Confirm the application cleanup job runs in the
deployment environment. Provider-side deletion and zero retention are not
verified for this workspace.

- [Anthropic commercial data retention policy](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)
- [Claude API data retention and feature eligibility](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- [Anthropic commercial terms and data processing addendum](https://www.anthropic.com/legal)

Extraction responses are marked private and non-cacheable so intermediary and
browser HTTP caches do not retain a second copy of the draft.

## Launch verification

The public offer card uses structured facts and an existing public summary,
where one was explicitly supplied. It does not derive a public excerpt from
the personal description. The search note and full offer description stay
behind the existing member visibility checks.

The listing upload client re-encodes photographs to JPEG through a canvas.
Three synthetic browser-upload outputs in the isolated local sink had no
EXIF, XMP, IPTC or comment segments. Actual R2 upload, delivery and deletion
still require a separate test bucket. Re-encoding is a browser step, so the
presigned upload and listing save do not independently verify stripped
metadata on caller-supplied JPEGs. A removed photograph can remain in
object storage after a listing edit, and listing deletion makes a best-effort
R2 deletion after the database commit. Account deletion has a persistent
cleanup queue for the objects it can still identify.

The retention period of a cached result in the application and Anthropic's
workspace retention are separate. The application allows reuse for one minute.
Physical removal after expiration depends on the next extraction by the
member or on the scheduled daily cleanup. The code review and isolated tests
do not establish the deployment's retention, legal or data-processing status.
