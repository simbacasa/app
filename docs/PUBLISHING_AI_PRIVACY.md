# Publishing AI privacy review

Claude extraction is optional. The publishing form discloses Anthropic
processing before submission. Only an authenticated publisher can call the
extraction route. The model receives the submitted text and a structured
extraction prompt. It has no tools for publishing or reading member records.

The server strips common emails, international phone numbers, labelled local numbers, possible IBANs, links and handles
before sending the text. This is pattern-based and can miss personal data,
including names, exact addresses, and locally formatted phone numbers. The
form asks users to leave out private data. The offer form can collect the
address separately after extraction.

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
