# V1.0 staging HQ application review

The Applications and verification queue shows separate email, identity and community statuses. For users with write permission, a pending application always has an approval control. If approval is unavailable, the disabled control explains the current blocker. The combined manual evidence and application review still uses its existing action. Email confirmation remains an activation requirement wherever it was already mandatory, following Boris’s decision to preserve the existing order.

This is a presentation change. The existing HQ permission checks, hosted identity decision and server-side approval transaction continue to govern writes. The separate community decision remains a manual action in HQ.

## Gil

- The staging test account picker signed in as Gil. The normal Join page showed a technical interruption even after one retry. The existing Verify route showed the expired attempt and opened a fresh Didit Sandbox session through Try again.
- Didit’s hosted test selector offered an approved result and a built-in example document. The flow then required a selfie capture. No real identity document or biometric data was supplied.
- To complete the camera-free test, use authorised access to Didit’s Sandbox simulation for Gil’s fresh session, with signed webhook delivery enabled. Do not copy identity data or credentials into the handover.
- In staging HQ, search for Gil and confirm Identity verification is Verified while Community approval is Pending. Boris can then choose Approve application and confirm. Check Gil’s activation and the controlled inbox separately.
- Hosted signature receipt, replay, approval, activation and actual inbox delivery remain pending.
