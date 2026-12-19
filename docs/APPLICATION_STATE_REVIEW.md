# Application state review

Community approval, identity, email, activation and the annual publishing membership are separate. A hosted provider result updates the verification attempt. The HQ decision is still required for community approval. Activation requires the existing approval, identity and email checks.

| State | Member-facing screen or next action | Access |
| --- | --- | --- |
| Visitor | Homepage and invitation guidance | Public discovery |
| Signed in without an application | Join the community, then the entry or invitation guidance | Public discovery |
| Eligible via Telegram or an invitation | Start or continue the application | Public discovery |
| Incomplete application | Return to the application, house rules or identity step | Public discovery |
| Email confirmation pending | Confirm the email through the existing account-email flow | Existing contact and activation restrictions |
| Identity check processing | Verification status with no duplicate start action | Existing restrictions |
| Identity check unsuccessful | Specific outcome, retry where available or request manual verification | Existing restrictions |
| Submitted and awaiting team review | Make yourself comfortable, with the sofa animation and Telegram update message. Homepage links to application status | Public discovery, with eligible application activity counts |
| Additional information requested | Application status opens the follow-up question | Existing restrictions |
| Application declined | Declined notice and existing support route | Public discovery |
| Approved and eligible for activation | Activate your account and the golden-key screen | Existing activation restrictions until completion |
| Activated without Roaring Membership | Explore, view offers and searches, contact other members and invite friends | Publishing follows the launch rules and existing entitlements |
| Activated with Roaring Membership | Same community access plus publishing while entitled | Publishing follows the existing membership rules |

The homepage and NoticeGlobe share the same application action. An activation button requires activation eligibility, and an unconfirmed application gets review wording even if the stored member flag is inconsistent with its approval record. Existing profile, Explore, listing access, contact and publishing checks continue to enforce permissions server-side. The review made no changes to email or Telegram triggers, payment handling or membership terms.

## Local review

- Application and verification fixtures: `/hosted-identity-review?state=all`
- Awaiting-review confirmation: `/hosted-identity-review?state=verified&view=application`
- Invitation, email, approval and activation fixtures: `/brand-lab/onboarding-review`
- Discovery across access levels: `/noticeglobe-review`
- Sign-in with seeded synthetic accounts: `/sign-in`

## Follow-up decisions

The hosted provider result and the HQ manual decision are separate. Decide whether confirmation emails should distinguish identity completion from the application having reached the review queue, and whether to show the same status wording for older accounts without a recorded approval timestamp. Confirm outbound delivery and callback-driven transitions on staging with synthetic data.
