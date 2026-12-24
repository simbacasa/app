# V1.0 staging HQ application review

The Applications and verification queue shows separate email, identity and community statuses. For users with write permission, a pending application always has an approval control. If approval is unavailable, the disabled control explains the current blocker. The combined manual evidence and application review still uses its existing action. Email confirmation remains an activation requirement wherever it was already mandatory, following Boris’s decision to preserve the existing order.

This is a presentation change. The existing HQ permission checks, hosted identity decision and server-side approval transaction continue to govern writes. The separate community decision remains a manual action in HQ.

## Gil

- The staging test account picker signed in as Gil. The normal Join page showed a technical interruption even after one retry. The existing Verify route showed the expired attempt and opened a fresh Didit Sandbox session through Try again.
- Didit’s hosted test selector offered an approved result and a built-in example document. The flow then required a selfie capture. No real identity document or biometric data was supplied.
- To complete the camera-free test, use authorised access to Didit’s Sandbox simulation for Gil’s fresh session, with signed webhook delivery enabled. Do not copy identity data or credentials into the handover.
- In staging HQ, search for Gil and confirm Identity verification is Verified while Community approval is Pending. Boris can then choose Approve application and confirm. Check Gil’s activation and the controlled inbox separately.
- Hosted signature receipt, replay, approval, activation and actual inbox delivery remain pending.

## Pending status and approval follow-up

Staging HQ at the preceding `ca3db98` deployment showed Gil’s confirmed email, pending application and two Didit attempts. The card labelled the current attempt Processing even though the stored generic `pending` value cannot establish that the applicant submitted the check. It showed no community action in an owner session that could otherwise write reports. The card can be populated from verification history separately from the community approval queue. The approval controls previously rendered only for queue entries.

HQ now displays a disabled approval action with the reason when a pending card is outside the queue or the session is read-only. The existing permission checks and approval logic continue to govern writes. **Check Didit status** reads one current, application-scoped session using the configured provider key. HQ displays only the status, with an explicit unavailable state if the key lacks access or the provider cannot be reached. A provider approval can appear as **Awaiting sync** until SimbaCasa records the signed result. This check does not update verification or approval.

If a Sandbox session needs camera-free completion, verify the existing session in the Didit Sandbox console or use the documented simulation with the already authorised Sandbox key and write scope. Confirm the result reaches the configured webhook and that the corresponding HQ card becomes Verified before handing community approval to Boris.
