export function GET() {
  return new Response(null, { status: process.env.NODE_ENV === "development" ? 204 : 404 });
}
