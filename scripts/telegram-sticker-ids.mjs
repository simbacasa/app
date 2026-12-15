/**
 * Read-only lookup. Run with the environment of the bot being configured.
 * node --env-file=.env.staging scripts/telegram-sticker-ids.mjs
 */
const token = process.env.TELEGRAM_BOT_TOKEN;
const setName = "SimbaCasaThePride";
const roles = [
  ["TELEGRAM_WELCOME_STICKER_ID", ["👋"]],
  ["TELEGRAM_MEMBERSHIP_STICKER_ID", ["🦁"]],
  ["TELEGRAM_CONNECTION_STICKER_ID", ["🏠", "☀", "🏠☀"]],
];

async function lookup() {
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is missing for this bot environment.");
  const response = await fetch(`https://api.telegram.org/bot${token}/getStickerSet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: setName }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  const body = await response?.json().catch(() => null);
  if (!body?.ok) throw new Error(`Telegram sticker lookup failed (status ${response?.status ?? "unavailable"}).`);
  const set = body.result;
  if (set?.name?.toLowerCase() !== setName.toLowerCase() || set.sticker_type !== "regular" || !Array.isArray(set.stickers)) {
    throw new Error("Unexpected sticker set returned.");
  }
  const matches = roles.map(([variable, emojis]) => {
    const candidates = set.stickers.filter(sticker => emojis.includes(sticker.emoji?.replace(/\uFE0F/g, "")));
    const [sticker] = candidates;
    if (candidates.length !== 1 || !(sticker.is_animated || sticker.is_video) || !/^[\w-]+$/.test(sticker.file_id ?? "")) {
      throw new Error(`Expected one animated or video sticker for ${variable}. Check the published emoji assignments.`);
    }
    return [variable, sticker.file_id];
  });
  if (new Set(matches.map(([, id]) => id)).size !== roles.length) throw new Error("Sticker IDs must be distinct.");
  for (const [variable, id] of matches) console.log(`${variable}=${id}`);
}

try {
  await lookup();
} catch (error) {
  console.error(error instanceof Error ? error.message : "Telegram sticker lookup failed.");
  process.exitCode = 1;
}
