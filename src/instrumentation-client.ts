import { startReports } from "./lib/browser-reports";

if (process.env.NEXT_PUBLIC_SENTRY_DSN) void startReports(process.env.NEXT_PUBLIC_SENTRY_DSN);
