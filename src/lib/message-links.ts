export function siteUrl(path = ""): string {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "") + path;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
