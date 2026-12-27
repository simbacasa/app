import type { ErrorEvent, Exception, StackFrame } from "@sentry/nextjs";

/**
 * What an error report may contain. We build a new report from this list instead of
 * removing things from Sentry's, so anything Sentry adds later stays out by itself.
 *
 * Never sent: the person, IP address, cookies, headers, form contents, search
 * parameters, IDs in addresses, clicks and earlier page views.
 */

const MAX_MESSAGE = 500;

/** Pages whose next part of the address is an ID or an invitation code. */
const idFollows = new Set(["experiences", "join", "listing", "listings", "members", "requests", "share", "stays"]);

/** The page without its search parameters, IDs or codes. */
export function safePath(path: string) {
  let hide = 0;
  return path.replace(/[?#][\s\S]*$/, "").split("/").map((part) => {
    if (!part) return part;
    if (hide > 0) { hide--; return "[id]"; }
    if (idFollows.has(part)) hide = part === "share" ? 2 : 1;
    return /^[a-z_-]{1,30}$/i.test(part) ? part : "[id]";
  }).join("/");
}

function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol.startsWith("http") ? url.origin + safePath(url.pathname) : undefined;
  } catch { return undefined; }
}

/** An error message without the values a person typed or that identify someone. */
export function safeMessage(message: string) {
  const query = message.startsWith("Failed query:");
  return message
    // Drizzle adds the values of the failed query after the query itself.
    .replace(/\n?\s*params:[\s\S]*$/i, "")
    .replace(/(https?:\/\/)[^\s"'<>]+/gi, (url) => {
      try { return new URL(url).origin + "/[address]"; } catch { return "[address]"; }
    })
    .replace(/[^\s"'<>()@]+@[^\s"'<>()@]+\.[^\s"'<>()@]+/g, "[email]")
    .replace(/(^|[\s"'(])@\w{3,}/g, "$1[username]")
    // Quoted values are often what somebody typed. In a query they are only table and column names,
    // and elsewhere a word_with_underscores is the name of a database rule.
    .replace(/"[^"\n]*"|“[^”\n]*”/g, (quoted) => (query ? /^"\w+"$/ : /^"[a-z]+(_[a-z]+)+"$/).test(quoted) ? quoted : '"[value]"')
    .replace(/'[^'\n]*'/g, "'[value]'")
    .replace(/\b(?=\w*\d)[\w-]{16,}\b/g, "[id]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[number]")
    .slice(0, MAX_MESSAGE);
}

/** Our own files as they are. For a script inside a page, the "file" is the page's address. */
function safeFile(file: string | undefined) {
  if (!file || file.includes("/_next/") || !/^https?:/i.test(file)) return file;
  return safeUrl(file);
}

/**
 * A stack begins with the error's message, and a message of several lines can be misread as code.
 * So we keep only what looks like a real file and line.
 */
function isCode({ filename, lineno, function: name }: StackFrame) {
  return lineno !== undefined && /^(app:\/\/\/|node:|file:\/\/|https?:\/\/|\/)[^\s"']+$/.test(filename ?? "")
    && /^[\w.$<>[\] #?:/-]{0,120}$/.test(name ?? "");
}

function safeFrame(frame: StackFrame): StackFrame {
  return {
    filename: safeFile(frame.filename),
    abs_path: safeFile(frame.abs_path),
    function: frame.function,
    module: frame.module,
    lineno: frame.lineno,
    colno: frame.colno,
    in_app: frame.in_app,
    platform: frame.platform,
    // Lines of our own code, never the values in them.
    pre_context: frame.pre_context,
    context_line: frame.context_line,
    post_context: frame.post_context,
  };
}

function safeException({ type, value, module, mechanism, stacktrace }: Exception): Exception {
  return {
    type,
    value: value === undefined ? undefined : safeMessage(value),
    module,
    mechanism: mechanism && {
      type: mechanism.type, handled: mechanism.handled, source: mechanism.source,
      exception_id: mechanism.exception_id, parent_id: mechanism.parent_id,
    },
    stacktrace: stacktrace && { frames: stacktrace.frames?.filter(isCode).map(safeFrame) },
  };
}

/** Which kind of browser, not its full description, which can single out one person. */
export function browserKind(agent: string) {
  const system = /iPhone|iPad|iPod/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android"
    : /Windows/.test(agent) ? "Windows" : /Mac OS/.test(agent) ? "Mac" : "Other";
  const browser = /Telegram/i.test(agent) ? "Telegram" : /Edg/.test(agent) ? "Edge" : /Firefox|FxiOS/.test(agent) ? "Firefox"
    : /Chrome|CriOS/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : "Other";
  return `${browser} on ${system}`;
}

export function safeEvent(event: ErrorEvent): ErrorEvent {
  const { nextjs, runtime, trace } = event.contexts ?? {};
  const page = event.request?.url && safeUrl(event.request.url);
  const text = (value: unknown) => typeof value === "string" ? value : undefined;
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    dist: event.dist,
    message: event.message === undefined ? undefined : safeMessage(event.message),
    exception: event.exception && { values: event.exception.values?.map(safeException) },
    transaction: event.transaction && event.transaction.split(" ").map((part) => part.includes("[") ? part : safePath(part)).join(" "),
    fingerprint: event.fingerprint,
    tags: { where: event.tags?.where, browser: event.tags?.browser },
    request: page ? { url: page } : undefined,
    contexts: {
      ...(trace ? { trace: { trace_id: trace.trace_id, span_id: trace.span_id } } : {}),
      ...(runtime ? { runtime: { name: runtime.name, version: runtime.version } } : {}),
      // The page's pattern, such as /listing/[id]. The address itself stays out.
      ...(nextjs ? { nextjs: { router_path: text(nextjs.router_path), route_type: text(nextjs.route_type) } } : {}),
    },
    debug_meta: event.debug_meta,
    sdk: { name: event.sdk?.name, version: event.sdk?.version, settings: { infer_ip: "never" } },
  };
}

/** Used in the server's and the browser's setup, so both follow the same rules. */
export const privateByDefault = {
  dataCollection: {
    userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
    databaseQueryData: false, stackFrameVariables: false,
  },
  sendClientReports: false,
  beforeBreadcrumb: () => null,
  beforeSend: safeEvent,
};

/** "staging" or "production", so an alert says where it happened. */
export function reportEnvironment(deployment: string | undefined) {
  return deployment === "production" ? "production" : deployment ? "staging" : "development";
}
