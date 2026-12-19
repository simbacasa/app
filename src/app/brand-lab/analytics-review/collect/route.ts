export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || request.headers.get("origin") !== "null") {
    return new Response(null, { status: 404 });
  }
  // The local review inspects requests in the browser. The collector stores nothing.
  await request.body?.cancel();
  return new Response(null, { status: 204 });
}
