/**
 * Tells the team about a fault that the code handled, so nobody would notice it otherwise.
 * Faults that reach Next.js are reported by src/instrumentation.ts.
 *
 * It only calls a function that instrumentation sets up, so nothing here loads Sentry,
 * and without NEXT_PUBLIC_SENTRY_DSN it does nothing.
 */
export type ErrorReporter = (error: unknown, where?: string) => void;

const shared = globalThis as typeof globalThis & { __simbacasaReportError?: ErrorReporter };

export function setErrorReporter(reporter: ErrorReporter) {
  shared.__simbacasaReportError = reporter;
}

/** `where` is a fixed text in our own words. Never put an ID, a name or a member's text in it. */
export function reportError(error: unknown, where?: string) {
  try {
    shared.__simbacasaReportError?.(error, where);
  } catch {
    // Reporting must never break the request it reports on.
  }
}
