import type { Instrumentation } from "next";

/** Error reports go to Sentry, which emails hello@simbacasa.com. Off without this setting. */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function register() {
  if (dsn && process.env.NEXT_RUNTIME === "nodejs") (await import("./lib/sentry-server")).startServerReports(dsn);
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(error, request, context);
};
