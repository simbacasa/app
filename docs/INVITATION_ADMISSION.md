# Invitation-only admission

The homepage and NoticeGlobe remain public. The globe's existing discovery levels determine which activity information and postings are available.

- The permanent Telegram group entry is `/join?step=telegram`. The original `/join` link also works after signing in with Telegram. Before saving eligibility, the server verifies the authenticated Telegram identity's group membership. Forwarding the group link does not confer membership.
- Personal renewably revocable links use `/join/<code>`. The server validates the link and records the inviter. The existing member eligibility rules govern link creation, independently of publishing membership.
- Returning applicants use their recorded invitation or submitted application. Approved applicants and activated members can sign in directly.
- Invitation redemption grants application eligibility. Review, identity verification, joining contributions, launch waivers and activation retain their existing rules.

Run the invitation integration tests against a disposable migrated local database using `npm run test:db -- src/lib/__tests__/invitations.db.test.ts`.
