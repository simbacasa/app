interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(widget: string): void;
}
declare global { interface Window { turnstile?: Turnstile } }

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | undefined;

function load() {
  return loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { loading = undefined; script.remove(); reject(new Error("Turnstile didn’t load")); };
    document.head.append(script);
  });
}

/**
 * Runs Cloudflare's check in `box` and returns its token. It starts only when someone sends a form, so
 * Cloudflare hears nothing before that. Nothing shows unless Cloudflare wants a tick in a box.
 * Without a token the server decides and gives the message.
 */
export async function botCheckToken(box: HTMLElement | null): Promise<string | undefined> {
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!sitekey || !box) return undefined;
  let widget: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string | undefined>((resolve, reject) => {
      const giveUpAfter = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => resolve(undefined), ms); };
      const giveUp = () => { resolve(undefined); return true; };
      giveUpAfter(15_000);
      load().then(() => {
        widget = window.turnstile?.render(box, {
          sitekey, appearance: "interaction-only", size: "flexible", theme: "light", retry: "never", "response-field": false,
          callback: resolve, "error-callback": giveUp, "timeout-callback": giveUp, "unsupported-callback": giveUp,
          "before-interactive-callback": () => {
            giveUpAfter(60_000);
            requestAnimationFrame(() => box.scrollIntoView({ block: "nearest" }));
          },
        });
        if (!widget) resolve(undefined);
      }).catch(reject);
    });
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    if (widget) window.turnstile?.remove(widget);
  }
}
