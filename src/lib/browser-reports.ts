/** Errors from before Sentry has loaded wait here. It loads after the page, so it never slows the page down. */
const waiting: unknown[] = [];
let send = (error: unknown) => { if (waiting.length < 10) waiting.push(error); };

/** For errors that a screen of ours has already caught. The browser itself tells Sentry about the others. */
export function reportBrowserError(error: unknown) {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) send(error);
}

export async function startReports(dsn: string) {
  const early = (event: ErrorEvent) => send(event.error);
  const earlyPromise = (event: PromiseRejectionEvent) => send(event.reason);
  window.addEventListener("error", early);
  window.addEventListener("unhandledrejection", earlyPromise);
  try {
    send = (await import("./sentry-browser")).startBrowserReports(dsn);
    waiting.splice(0).forEach(send);
  } catch {
    // Blocked or offline. The site works the same without reports.
  } finally {
    window.removeEventListener("error", early);
    window.removeEventListener("unhandledrejection", earlyPromise);
  }
}
