/** Next may use an internal listener address in the request URL. */
export function applicationFormOrigin(request: Request) {
  const origin = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  return request.headers.get("origin") === origin ? origin : null;
}
