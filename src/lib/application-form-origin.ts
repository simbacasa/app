/** Next may use an internal listener address in the request URL. */
export function applicationFormOrigin(request: Request) {
  const origin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  const sent = request.headers.get("origin");
  if (sent === origin) return origin;
  // A page that hides its address, such as an invite link, keeps doing so while someone clicks on
  // from there, and its forms then send "null". The browser still says they came from this site.
  return sent === "null" && request.headers.get("sec-fetch-site") === "same-origin" ? origin : null;
}
