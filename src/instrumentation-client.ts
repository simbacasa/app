import { startReports } from "./lib/browser-reports";
import { listenForGoingBack } from "./lib/window-history";

listenForGoingBack();

if (process.env.NEXT_PUBLIC_SENTRY_DSN) void startReports(process.env.NEXT_PUBLIC_SENTRY_DSN);
