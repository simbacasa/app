import {
  BrowserClient, dedupeIntegration, defaultStackParser, eventFiltersIntegration, functionToStringIntegration,
  getCurrentScope, globalHandlersIntegration, linkedErrorsIntegration, makeFetchTransport,
} from "@sentry/nextjs";
import { browserKind, privateByDefault, reportEnvironment } from "./error-report-privacy";

/**
 * Sentry in the browser with error reports only. Its usual start-up also brings page timings,
 * visits and screen recording, which we don't use and members would have to download.
 * Nothing is stored on the member's device.
 */
export function startBrowserReports(dsn: string) {
  const browser = browserKind(navigator.userAgent);
  const client = new BrowserClient({
    ...privateByDefault,
    dsn,
    environment: reportEnvironment(process.env.NEXT_PUBLIC_VERCEL_ENV),
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [
      eventFiltersIntegration(), functionToStringIntegration(), globalHandlersIntegration(),
      linkedErrorsIntegration(), dedupeIntegration(),
    ],
    beforeSend: (event) => privateByDefault.beforeSend({ ...event, tags: { browser }, request: { url: location.href } }),
  });
  getCurrentScope().setClient(client);
  client.init();
  return (error: unknown) => { getCurrentScope().captureException(error); };
}
