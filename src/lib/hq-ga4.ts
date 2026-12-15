import { createSign } from "node:crypto";
import { unstable_cache } from "next/cache";
import { getVercelOidcToken } from "@vercel/oidc";
import { eligiblePage } from "./site-analytics";

const oauthUrl = "https://oauth2.googleapis.com/token";
const scope = "https://www.googleapis.com/auth/analytics.readonly";
const metrics = ["activeUsers", "newUsers", "sessions", "screenPageViews"];

type DateRange = { startDate: string; endDate: string };
type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: Row[]; metadata?: { subjectToThresholding?: boolean; dataLossFromOtherRow?: boolean } };
// Either a service account key, or keyless: a Workload Identity provider that trusts Vercel's OIDC token.
type Config = { property: string; email: string } & ({ key: string } | { provider: string; oidcToken: () => Promise<string> });

export function gaPropertyId(reference: string) {
  return /^(?:a\d+p|properties\/)?(\d+)$/.exec(reference.trim())?.[1] ?? null;
}

function credentials(): Config | null {
  if (process.env.HQ_SYNTHETIC_TEST === "true") return null;
  const { HQ_GA4_PROPERTY_ID, HQ_GA4_SERVICE_ACCOUNT_EMAIL, HQ_GA4_SERVICE_ACCOUNT_PRIVATE_KEY, HQ_GOOGLE_WIF_PROVIDER } = process.env;
  const property = gaPropertyId(HQ_GA4_PROPERTY_ID ?? "");
  if (!property || !HQ_GA4_SERVICE_ACCOUNT_EMAIL) return null;
  if (HQ_GA4_SERVICE_ACCOUNT_PRIVATE_KEY) {
    return { property, email: HQ_GA4_SERVICE_ACCOUNT_EMAIL, key: HQ_GA4_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, "\n") };
  }
  // Same Vercel production identity and pool as the HQ directory check (hq-directory.ts).
  const provider = HQ_GOOGLE_WIF_PROVIDER?.trim().replace(/^(?:https:)?\/\/iam\.googleapis\.com\//, "");
  if (!provider || !/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[\w-]+\/providers\/[\w-]+$/.test(provider)) return null;
  return { property, email: HQ_GA4_SERVICE_ACCOUNT_EMAIL, provider, oidcToken: getVercelOidcToken };
}

async function accessToken(config: Config, request: typeof fetch) {
  const fail = () => { throw new Error("Analytics authentication failed"); };
  if ("key" in config) {
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: config.email, scope, aud: oauthUrl, iat: now, exp: now + 300 };
    const assertion = [JSON.stringify({ alg: "RS256", typ: "JWT" }), JSON.stringify(claims)]
      .map(value => Buffer.from(value).toString("base64url")).join(".");
    const signature = createSign("RSA-SHA256").update(assertion).sign(config.key, "base64url");
    const result = await request(oauthUrl, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${assertion}.${signature}` }),
    });
    const token = result.ok ? (await result.json()).access_token : null;
    return typeof token === "string" && token ? token : fail();
  }
  const subjectToken = await config.oidcToken().catch(() => "");
  if (!subjectToken) return fail();
  const exchanged = await request("https://sts.googleapis.com/v1/token", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange", audience: `//iam.googleapis.com/${config.provider}`,
      scope: "https://www.googleapis.com/auth/cloud-platform", requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt", subjectToken,
    }),
  });
  const federated = exchanged.ok ? (await exchanged.json()).access_token : null;
  if (typeof federated !== "string" || !federated) return fail();
  const impersonated = await request(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(config.email)}:generateAccessToken`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
    headers: { authorization: `Bearer ${federated}`, "content-type": "application/json" },
    body: JSON.stringify({ scope: [scope], lifetime: "300s" }),
  });
  const token = impersonated.ok ? (await impersonated.json()).accessToken : null;
  return typeof token === "string" && token ? token : fail();
}

export async function fetchGa4Reports(config: Config, current: DateRange, previous: DateRange, request = fetch) {
  const token = await accessToken(config, request);

  function report(range: DateRange, dimensions: string[], names: string[], limit = 12) {
    return { dateRanges: [range], dimensions: dimensions.map(name => ({ name })), metrics: names.map(name => ({ name })),
      ...(dimensions.length ? { limit, orderBys: dimensions[0] === "date"
        ? [{ dimension: { dimensionName: "date" } }]
        : [{ metric: { metricName: names[0] }, desc: true }] } : {}) };
  }
  async function batch(requests: ReturnType<typeof report>[]) {
    const response = await request(`https://analyticsdata.googleapis.com/v1beta/properties/${config.property}:batchRunReports`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ requests }),
    });
    if (!response.ok) throw new Error("Analytics reports unavailable");
    const result = await response.json() as { reports?: Report[] };
    if (result.reports?.length !== requests.length) throw new Error("Incomplete Analytics reports");
    return result.reports;
  }
  const [main, breakdown] = await Promise.all([
    batch([report(current, [], metrics), report(previous, [], metrics),
      report(current, ["date"], ["activeUsers"], 366), report(current, ["newVsReturning"], ["activeUsers"]),
      report(current, ["deviceCategory"], ["sessions"])]),
    batch([report(current, ["sessionDefaultChannelGroup"], ["sessions"]), report(current, ["sessionSource"], ["sessions"]),
      report(current, ["pagePath"], ["screenPageViews"], 50), report(current, ["country"], ["activeUsers"])]),
  ]);
  const getNumbers = (row?: Row) => row?.metricValues?.map(({ value }) => Number.isFinite(Number(value)) && value !== "" ? Number(value) : null) ?? [];
  const rows = (value: Report) => (value.rows ?? []).flatMap(row => {
    const label = row.dimensionValues?.[0]?.value;
    const [count] = getNumbers(row);
    return label && count !== null && count !== undefined ? [{ label, count }] : [];
  });
  const pages = rows(breakdown[2]).flatMap(row => {
    const page = eligiblePage(row.label, new URLSearchParams());
    return page ? [{ label: page.title, count: row.count }] : [];
  }).slice(0, 12);
  return { totals: getNumbers(main[0].rows?.[0]), previous: getNumbers(main[1].rows?.[0]), traffic: rows(main[2]),
    returning: rows(main[3]), devices: rows(main[4]), channels: rows(breakdown[0]), sources: rows(breakdown[1]),
    pages, countries: rows(breakdown[3]), limited: [...main, ...breakdown].some(r => r.metadata?.subjectToThresholding || r.metadata?.dataLossFromOtherRow),
    refreshedAt: new Date().toISOString() };
}

const cachedReport = unstable_cache(async (property: string, current: DateRange, previous: DateRange) => {
  const config = credentials();
  if (!config || config.property !== property) throw new Error("Analytics is unavailable");
  return fetchGa4Reports(config, current, previous);
}, ["hq-ga4-aggregates-v1"], { revalidate: 3600 });

export async function hqAnalytics(current: DateRange, previous: DateRange) {
  const config = credentials();
  if (!config) return { status: "unconfigured" } as const;
  try {
    return { status: "ready", report: await cachedReport(config.property, current, previous) } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}
