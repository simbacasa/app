import { launchEvents } from "./launch-analytics";
import { publicPages } from "./site-analytics";

export function analyticsFrame(id: string | null, preview = false) {
  if (!id && !preview) return new Response(null, { status: 404 });
  const html = `<!doctype html><meta charset="utf-8"><script>
    const id = ${JSON.stringify(id)};
    const preview = ${preview};
    let client;
    const publicPages = ${JSON.stringify(publicPages)};
    const launchEvents = new Set(${JSON.stringify(launchEvents)});
    function gtag(){ dataLayer.push(arguments); }
    window.dataLayer = [];
    addEventListener("message", function(event) {
      if (event.source !== parent || parent === window || !event.data) return;
      if (!preview && event.origin !== "https://simbacasa.com") return;
      if (preview && !/^http:\\/\\/(127\\.0\\.0\\.1|localhost)(:[0-9]+)?$/.test(event.origin)) return;
      if (event.data === "simbacasa:analytics-ping") {
        parent.postMessage("simbacasa:analytics-ready", event.origin);
        return;
      }
      const message = event.data;
      if (!/^[a-zA-Z0-9.-]{8,70}$/.test(message.client)) return;
      const isPage = message.type === "simbacasa:page-view"
        && Object.hasOwn(publicPages, message.path) && publicPages[message.path] === message.title;
      const isLaunch = message.type === "simbacasa:launch-event" && launchEvents.has(message.name);
      if (!isPage && !isLaunch) return;
      const path = isPage ? message.path : "/";
      const title = isPage ? message.title : "SimbaCasa";
      const location = "https://simbacasa.com" + path;
      const name = isPage ? "page_view" : message.name;
      const fields = {page_location:location, page_referrer:"", page_title:title};
      if (preview) {
        fetch("/brand-lab/analytics-review/collect", {
          method: "POST", mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer",
          body: JSON.stringify({event:name,client_id:message.client,...fields})
        });
        return;
      }
      if (!client) {
        client = message.client;
        gtag("consent", "default", {analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
        // GA4 only keeps to these when they are set before "js". The same fields in "config" are ignored.
        gtag("set", {
          send_page_view:false, client_id:client, allow_google_signals:false,
          allow_ad_personalization_signals:false, ...fields
        });
        gtag("js", new Date());
        gtag("config", id, {send_page_view:false});
        const script = document.createElement("script");
        script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
        script.referrerPolicy = "no-referrer";
        document.head.appendChild(script);
      } else if (isPage) gtag("set", fields);
      gtag("event", name, {send_to:id,...fields});
    });
    parent.postMessage("simbacasa:analytics-ready", "*");
  </script>`;
  return new Response(html, { headers: {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": preview
      ? "default-src 'none'; script-src 'unsafe-inline'; connect-src http://127.0.0.1:* http://localhost:*; frame-ancestors 'self'"
      : "default-src 'none'; script-src 'unsafe-inline' https://www.googletagmanager.com; connect-src https://*.google-analytics.com https://*.analytics.google.com; img-src https://*.google-analytics.com; frame-ancestors https://simbacasa.com",
  } });
}
