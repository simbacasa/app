# Community access and publishing at launch

Telegram authenticates the account. Community application and approval are separate steps. Approved applicants complete account activation, including the existing identity and email requirements where applicable. Activated members can browse Explore, open full postings and profiles and contact members without a paid publishing subscription. The existing joining contribution and launch waivers still govern initial activation. A recurring publishing membership and existing launch entitlements govern publishing.

Signed-in applicants who have yet to activate see city-level totals on NoticeGlobe. The totals use the normal active and eligible posting filters and include short, medium and long stays. The existing signed-out experience is unchanged.

New home offers require two explicit confirmations through the manual and assisted publishing form and the create API. Existing edits and listing restoration retain their current rules. Home searches have no home-offer confirmations and the existing per-city limit still applies to offers only.

The authenticated daily job sends a city-count summary for the previous complete UTC day to the existing Telegram listings topic. It counts eligible new offers and searches by creation time. Edits, renewals and restorations do not create new publications. Empty days send nothing. The existing Telegram tracking prevents concurrent duplicate summaries and holds uncertain sends for review. Private publication and membership messages continue to use their existing delivery paths. The launch job and publishing routes no longer call automated match delivery. Saved match preferences and matching logic remain available for future use.

Verify the daily summary, empty day and private confirmations using a private test group and test bot. Use synthetic posts in at least two cities and check that group messages contain only the city counts and the Explore button. Existing legacy group messages continue through normal inactive-post cleanup. Rental duration restrictions, registration numbers and local requirements remain open for separate review.

Local verification passed 508 unit tests and 120 database tests using PostgreSQL/PostGIS, with mocked Telegram transport. Production delivery requires review and approval.
