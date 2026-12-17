# Approved expressive Telegram stickers

The approved pack is SimbaCasa-Expressive-Stickers.zip. The artwork, frame timing and existing production notification mappings remain as approved. The accompanying Integration-manifest.json identifies each approved WebM by SHA-256 and records the existing environment variable where applicable.

| Approved sticker | File | Configuration and event |
| --- | --- | --- |
| Welcome to the Pride | welcome.webm | TELEGRAM_WELCOME_STICKER_ID, after verified community activation, including the waiver and joining-payment routes |
| Happy Roar | happy-roar.webm | TELEGRAM_MEMBERSHIP_STICKER_ID, first confirmed paid publishing activation, including a combined successful publication |
| Found a Home | found-a-home.webm | TELEGRAM_CONNECTION_STICKER_ID, successful recorded home connection, once per eligible host and guest |
| Thank You | thank-you.webm | Discretionary use |
| See You Around | see-you-around.webm | Discretionary use |

## Native testing for Ezequiel

1. Confirm the isolated application environment, test bot, private sticker pack and explicitly approved test accounts. Keep bot credentials in the staging secret store and check the bot username with getMe before sending. Ask each participant to start the test bot. Do not copy production credentials or seed real Telegram identifiers.
2. Import all five WebMs into an isolated video sticker set using the approved test owner. Compare its contents to the manifest. The existing `scripts/telegram-sticker-ids.mjs` looks up the old published pack and assumes its old emoji assignments. For this test set, use its exact set name with getStickerSet and confirm the five returned items visually. Use distinctive metadata for the two wave poses in the test set or identify the stickers by upload records. Never identify Welcome solely by a shared 👋 emoji. Record the test bot's file_id for each sticker after confirming which asset it represents. file_unique_id is useful for cross-checking identity, while the application's settings require file_id.
3. In the isolated staging environment set only the three mapped variables. Test activation, first paid purchase with and without immediate successful publication, delayed and failed publication, both recipients of a confirmed connection, repeat events, disabled IDs and a deliberately invalid ID. Keep Thank You and See You Around discretionary and verify those two in the private test conversation. Use the mocked timeout check for uncertain provider acceptance, without attempting to induce an ambiguous send to any real recipient.
4. Capture Telegram Desktop, iOS and Android where available, each in light and dark mode. Record client version and device. Check the real display size, contrast, alpha, sharp edges, padding during movement and repeat loop. Review all five animations and inspect any suspect frame. Record import and delivery acceptance separately from visual checks.

Telegram accepts 512-pixel-sided, silent VP9 WebM video stickers of up to three seconds, up to 30 fps and up to 256 KB. File IDs are bot-specific. [Telegram sticker requirements](https://core.telegram.org/stickers) · [Telegram Bot API](https://core.telegram.org/bots/api#sendsticker)

## Production rollout and rollback

Production stays unchanged until native testing passes and a separate rollout is approved. Record the current production sticker IDs and the last working application revision. Obtain the promoted pack's three IDs under the production bot's own identity, validate the role mapping and apply only those configuration values during the approved release. Verify text precedes each sticker and existing claims suppress duplicates. Keep Thank You and See You Around free of automatic triggers and leave sensitive communication paths unchanged.

If a format, rendering, mapping or delivery problem appears, restore the previous IDs or clear the three optional sticker settings to return to text-only delivery. Preserve the notification claims and avoid replaying settled messages. Keep previous files and settings available until rollout has passed.
