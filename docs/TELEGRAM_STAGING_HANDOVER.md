# Telegram staging handover

> For current readiness, test counts and next steps, use the [joint membership and Telegram handover](MEMBERSHIP_TELEGRAM_JOINT_HANDOVER.md). The detailed notes below retain the original verification history.

This change updates onboarding, private publication confirmations and Telegram group listing actions. Production delivery remains pending staging review.

| Event | Recipient | Template | Destination |
| --- | --- | --- | --- |
| Bot chat or Start | Telegram user | Hey, welcome to SimbaCasa! | Homepage |
| Identity photos accepted for a pending application | Applicant | Thanks for applying! | Join status |
| HQ requests more information | Applicant | Almost there! | Join status |
| ID check rejected | Applicant | Let's try once more. | Verification |
| Approval and verification complete, payment required | Applicant | You're almost in! | Joining checkout |
| Verified activation, including eligible waived joining | Member | Welcome to the pride! | Homepage |
| Application rejected | Applicant | Thanks for your interest in SimbaCasa. | Join status |
| Invitation activation | Inviter with privacy eligibility | A little news from your pride! | Invitations |
| Home connection recorded | Host and seeker | Your home found someone! / You found a home! | My Posts / Profile |
| Instant or daily match | Seeker according to preferences | Something for you? / Today’s matches | Listing details / Explore |
| New offer or search published | Listing owner | Your home is on the Noticeboard! / Your search is out there! | Listing details |
| Public listing active, updated or removed | Telegram group topic | Existing structured listing details with View home or View search | Listing details |

English and German private templates live in `src/lib/telegram-community-copy.ts` and `src/lib/telegram-membership-copy.ts`. Language selection is described below.

Group posts now use Telegram buttons. Existing post reconciliation, topic selection and visibility rules remain in place. Deleted-post fallback clears the button. Any legacy post that has yet to be reconciled still uses its existing format.

The older approval, joining and ID welcome messages were replaced. The email completion route reevaluates eligibility after verification commits. HQ currently prevents approving a new-model applicant before account email verification. The email completion hook also supports accounts whose existing approval and identity verification allow email to be the final step. Group admission now checks the same onboarding readiness as the website, including activation.

## Additional staging dependencies

- Verify test bot permissions and topic IDs with a private staging group and approved test recipients.
- Native unread-message notifications remain disabled. No conversation system is introduced here.
- The separate Stripe webhook, clock, and renewal checks remain in the membership staging verification report.

## Membership communication update

Apply migration `0063_notification_language.sql` before using this version.

| Event | Recipient and trigger | Action |
| --- | --- | --- |
| Thanks for your roar | Active subscription and a newly recorded paid initial invoice | My membership |
| Combined home or search celebration | Same paid checkout and exact successful publication attempt for the same member, committed before the dispatch decision | View my post or View my search |
| See you around | Stripe confirms a scheduled voluntary cancellation. Includes the affected-listing date when there are eligible paid posts | My membership |
| A little hiccup | Confirmed unpaid renewal invoice, once per invoice | My membership |
| A little heads-up | Known expiry in the next seven days with affected paid listings | My membership |
| Your membership has ended | Expired paid period, with affected listings still in grace | My membership |
| Your posts are taking a little break | The expiry job has actually paused affected posts | My posts |
| Welcome back | Reactivation confirmed, or renewal failure recovered. Actual restorations are counted using the existing eligibility rules | My membership or My posts |
| A new chapter / Here's to the next chapter | Reachable activated members from the configured free publishing launch window | Explore membership or What's next |
| Free joining cutoff / protected application | Reachable invited applicants with no completed submission, or with a completed launch-waived submission | My application |
| How was your stay? | Existing private stay feedback reminder schedule | Share feedback |

Telegram claims are durable. A definite rate-limit failure can retry. An ambiguous timeout retains its claim to avoid duplicate messages. A blocked bot never changes the member’s website access. Routine successful renewals, protected launch posts without affected paid posts and edits do not receive additional notices. Old pre-charging promotions and the routine three-day reminder have been retired.

The publishing journey still completes in the browser. The notification dispatcher chooses the combined message only if the checkout’s exact saved publication has already committed. If the webhook reaches notification dispatch first, it sends the independent activation immediately and the later publication has its own confirmation. No payment or contractual email waits for Telegram or the publishing draft.

Members can set English or German under Profile. The notification resolver prioritises that account setting, then the Telegram language observed when the user starts the bot, then English. There is no billing locale fallback. Approved stickers can be enabled in the staging test bot with `TELEGRAM_WELCOME_STICKER_ID`, `TELEGRAM_MEMBERSHIP_STICKER_ID` and `TELEGRAM_CONNECTION_STICKER_ID` after the assets are approved and their Telegram file IDs are available. They remain disabled by default.

Staging still needs actual delivery with an isolated bot and chat, Stripe webhook replay and test-clock verification, and review of the configured launch dates. Confirm the application deadlines and grace timestamps in both languages against the approved rules. No live Stripe or Telegram configuration was modified.

## Published SimbaCasa The Pride sticker pack

[SimbaCasa The Pride](https://t.me/addstickers/SimbaCasaThePride) is the source for milestone stickers. The existing private notification sends its approved text and button first, then attempts a sticker. A sticker failure leaves the text claim settled and does not trigger a retry.

| Sticker | Eligible milestone | Environment setting |
| --- | --- | --- |
| Welcome to the Pride 👋 | Verified community activation, including waived joining and activation after the joining contribution | `TELEGRAM_WELCOME_STICKER_ID` |
| Happy Roar 🦁 | First paid publishing membership, including a combined publication confirmation | `TELEGRAM_MEMBERSHIP_STICKER_ID` |
| Found a Home 🏠☀️ | Confirmed home connection, once for each recipient | `TELEGRAM_CONNECTION_STICKER_ID` |

1. On a trusted machine with the **test bot** token in a private environment file, run `node --env-file=.env.staging scripts/telegram-sticker-ids.mjs`. The command calls only `getStickerSet`. It validates the emoji mapping and writes no configuration. The workspace has no test bot token.
2. Set its three outputs in the isolated staging server configuration. File IDs are bot-specific. Repeat the lookup independently for other bots as authorised. Leave the production settings unset until staging approval.
3. With synthetic users who have started the test bot, complete a verified activation via a launch waiver and via a sandbox joining payment. Exercise monthly, annual and custom first payments, including same-journey publication, then confirm successive renewals, contribution changes, reactivation and ordinary publications show no sticker. Record a successful connection and open both test chats.
4. On mobile, verify the correct sticker follows the text, animates, has a transparent background and leaves the text button usable. Replay the same events and verify no duplicates. Try an invalid staging sticker ID and verify text still arrives once. Restore the correct staging ID after the check.

Live lookup and test-bot delivery remain pending isolated bot access. No real messages were sent.

Local verification passed 17 Telegram unit tests and 32 membership and notification integration tests on isolated PostgreSQL 16/PostGIS. The sticker lookup produced the expected environment settings against a mocked Bot API response.
