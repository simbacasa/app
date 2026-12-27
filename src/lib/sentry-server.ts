import * as Sentry from "@sentry/nextjs";
import { privateByDefault, reportEnvironment } from "./error-report-privacy";
import { setErrorReporter } from "./report-error";

/** Only what catching an error needs. Sentry's other defaults follow requests, sessions and installed packages. */
const wanted = new Set([
  "EventFilters", "FunctionToString", "LinkedErrors", "Dedupe", "ContextLines",
  "OnUncaughtException", "OnUnhandledRejection", "DistDirRewriteFrames",
]);

export function startServerReports(dsn: string) {
  Sentry.init({
    ...privateByDefault,
    dsn,
    environment: reportEnvironment(process.env.VERCEL_ENV),
    enableOpenTelemetrySetup: false,
    integrations: (defaults) => defaults.filter(({ name }) => wanted.has(name)),
  });
  setErrorReporter((error, where) => {
    // Without an error of their own, reports would all look alike to Sentry and arrive as one.
    if (error instanceof Error) Sentry.captureException(error, { tags: { where } });
    else Sentry.captureException(new Error(where ?? "Unknown error"), { tags: { where }, fingerprint: [where ?? "Unknown error"] });
  });
}
