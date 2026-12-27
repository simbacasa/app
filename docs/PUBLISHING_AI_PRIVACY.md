# Publishing AI privacy review

Claude extraction is optional. The publishing form discloses Anthropic
processing before submission. Only an authenticated publisher can call the
extraction route. The model receives the submitted text and a structured
extraction prompt. It has no tools for publishing or reading member records.

Before sending text to the provider, the server strips patterns for common
emails, phone numbers, possible IBANs, links, handles, lines labelled as an
address and precise coordinates. Street addresses in running text are left to
the address check below: broad patterns that find them also remove ordinary
text such as "during 3 months". Pattern-based redaction can miss unusual formats and
names. The form asks members to leave private information out of pasted text.
An offer uses a confirmed city and, when available, a known neighbourhood.
Saving an existing offer replaces its address and coordinates with a coarse
location and clears the private address field. See the [legacy rollout
plan](HOME_SHARING_EXPERIENCES.md#legacy-location-review-and-rollout) for offers
that have yet to be edited.

The pasted text stays in the mounted form. The AI endpoint does not store raw
input or log the text, extracted output or credentials. The extraction cache
stores a hash of the redacted input, a member ID, and the validated result for
short-term reuse. The result can still contain personal information. It is
eligible for reuse for one minute, removed on subsequent extraction by that
member once expired, and otherwise removed by the daily job. Deleting the member
removes these rows through the database foreign key. A daily count per member is kept
under a hash of the member ID for eight days, without any text. Application errors are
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

## Address check when saving

Saving a home offer or search sends its text fields to Anthropic (Claude Haiku
5.5): an offer's title, description, short description, costs, floor,
shared-living details and swap destination, and a search's note. Fields
without a digit are not sent, and a post without any digit is not checked. The
request contains only the text, without member or account identifiers. The
model returns the exact excerpts it identifies as addresses or coordinates.
The server replaces only excerpts that occur in the text and contain a number,
so the rest of the text stays as the member wrote it.

Validation removes lines labelled as an address and coordinates before the
check, and asks the member to take out phone numbers, @names and chat or payment links. Narrow patterns
also remove plainly written addresses such as "Weserstraße 58" on every save.
Without an API key, when the request fails, or after eight seconds, only the
patterns apply. Failures are logged by error class only. The
check stores nothing besides the saved post.

Unlike AI drafting, the check applies to every save. The privacy notice
describes it in the posts and recipients sections. The verification steps
above (data controls, retention, contract terms and transfers) apply to it too.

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

## Local location review

Use `/brand-lab/offer-location?mode=ai` to review the city confirmation and recognised neighbourhood hint with a synthetic extraction. The local preview has no Claude credentials. Production extraction and delivery have to be verified in an authorised staging environment before enabling text assistance. City-only offers display city and country and a broad city-area highlight. A recognised, resolved neighbourhood uses a smaller area highlight. No historical address backfill was run.
