# Community access and publishing at launch

Telegram authenticates the account. Community application and approval are separate steps. Approved applicants complete account activation, including the existing identity and email requirements where applicable. Activated members can browse Explore, open full postings and profiles and contact members without a paid publishing subscription. The existing joining contribution and launch waivers still govern initial activation. A recurring publishing membership and existing launch entitlements govern publishing.

Signed-in applicants who have yet to activate see city-level totals on NoticeGlobe. The totals use the normal active and eligible posting filters and include short, medium and long stays. The existing signed-out experience is unchanged.

New home offers require two explicit confirmations through the manual and assisted publishing form and the create API. Existing edits and listing restoration retain their current rules. Home searches have no home-offer confirmations and the existing per-city limit still applies to offers only.

Each home and each search gets its own post in the Telegram group, as described in [Where posts go on Telegram](DECISIONS.md#where-posts-go-on-telegram-ezequiel-9-dec-2026). The daily city-count summary has been removed (23 December 2026). Private publication and membership messages continue to use their existing delivery paths. Rental duration restrictions, registration numbers and local requirements remain open for separate review.

Local verification passed 508 unit tests and 120 database tests using PostgreSQL/PostGIS, with mocked Telegram transport. Production delivery requires review and approval.
