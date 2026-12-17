# SimbaCasa admission

The public site and NoticeGlobe remain available to everyone. New applicants can start an application through either server-verified route.

```mermaid
flowchart TD
  G[Existing Telegram community link] --> T[Telegram authentication]
  P[Personal link from an activated inviter] --> T
  T --> V{Server validates the route}
  V -->|Confirmed Telegram group| A[Application and agreements]
  V -->|Valid personal link| A
  V -->|Telegram check unavailable| R[Retry]
  V -->|Neither route eligible| X[Invitation guidance and public discovery]
  A --> I[Identity information and complete submission]
  I --> H[HQ identity verification and application review]
  A --> E[Email confirmation before or after HQ review]
  H -->|Approved| C[Activation requirements checked]
  E --> C
  H -->|Rejected| B[Restricted access]
  C --> J[€7 joining contribution or applicable launch waiver]
  J --> M[Verified community access]
```

- Existing group participants can use `/join?step=telegram` or sign in and continue at `/join`. The app checks group membership once signed in and the application server verifies eligibility before accepting applicant data. A technical failure offers a retry. A confirmed non-member is shown the normal invitation guidance.
- Valid personal links use `/join/<code>` and work for both group members and non-members. An explicitly supplied invalid link does not act as a group admission request. The person can open the separate group entry route.
- The first recorded admission route is preserved. HQ can see the Telegram group route or personal invitation and inviter. Neither route approves, verifies or activates the account.
- Members and returning applicants can sign in directly. A previously confirmed group admission or an existing application remains resumable. Activated accounts are independent of later group membership and publishing payment.
- Personal links may be reused until revoked, disabled or regenerated. Activated members can create them without a paid publishing membership.

## Staging checks

Use disposable PostgreSQL/PostGIS, synthetic Telegram accounts, and an isolated bot configured to read the test group. Test group member with and without a personal invitation, outside member with and without a valid code, rotated/disabled codes, a failed Bot API check, both resume routes and an activated member who left the group. Assert the admission source, inviter attribution, and protected APIs for pending and rejected accounts. Record the results against the release revision. No live invitations or application messages should be sent during testing.
