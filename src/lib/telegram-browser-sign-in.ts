/**
 * Signing in inside Telegram's own browser, where links from our bot open.
 *
 * Telegram's normal sign-in page hands over to the Telegram app with a link, and the app ignores
 * that link when it is tapped inside its own browser. There, Telegram's script asks the app
 * directly: the person confirms in Telegram and we get the same signed ID token.
 * https://core.telegram.org/api/url-authorization and https://core.telegram.org/bots/telegram-login
 *
 * The script is loaded only inside Telegram's browser. Nobody else contacts Telegram before they
 * choose to sign in.
 */
import { authClient, signIn } from "./auth-client";

const SCRIPT = "https://oauth.telegram.org/js/telegram-login.js";
const supportWait = 2_000;

type ReceiveEvent = (type: string, data: unknown) => unknown;
type Receiver = { receiveEvent?: ReceiveEvent };
type TelegramWindow = Window & {
  TelegramWebviewProxy?: { postEvent(type: string, data: string): void };
  Telegram?: {
    WebView?: Receiver; TelegramGameProxy?: Receiver;
    Login?: { auth(options: { client_id: number; nonce: string; scope: string[] },
      callback: (result: { id_token?: string; error?: string }) => void): void };
  };
};

const telegramWindow = () => window as TelegramWindow;

export function inTelegramBrowser(): boolean {
  return Boolean(telegramWindow().TelegramWebviewProxy);
}

const listeners = new Set<(type: string) => void>();
let ready: Promise<boolean> | null = null;

/** Telegram's script says nothing when the app can't do this or the person says no, so listen along. */
function listenAlong() {
  const telegram = telegramWindow().Telegram;
  for (const receiver of new Set([telegram?.WebView, telegram?.TelegramGameProxy])) {
    const original = receiver?.receiveEvent;
    if (!receiver || !original) continue;
    receiver.receiveEvent = (type, data) => {
      const result = original.call(receiver, type, data);
      listeners.forEach(listener => listener(type));
      return result;
    };
  }
}

function prepare(): Promise<boolean> {
  return ready ??= new Promise<boolean>(resolve => {
    const finish = (supported: boolean) => {
      window.clearTimeout(timer);
      listeners.delete(heard);
      if (!supported) ready = null;
      resolve(supported);
    };
    const heard = (type: string) => { if (type === "oauth_supported") finish(true); };
    let timer = window.setTimeout(() => finish(false), 10_000);
    const ask = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => finish(false), supportWait);
      telegramWindow().TelegramWebviewProxy?.postEvent("oauth_request", "{}");
    };
    listeners.add(heard);
    if (telegramWindow().Telegram?.Login) return ask();
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => { listenAlong(); ask(); };
    script.onerror = () => { script.remove(); finish(false); };
    document.head.append(script);
  });
}

/**
 * "unsupported" means this Telegram app can't do it, so the normal way is worth a try.
 * Resolves only once the person has answered in Telegram.
 */
export async function signInInTelegramBrowser(): Promise<"signed-in" | "declined" | "failed" | "unsupported"> {
  if (!await prepare()) return "unsupported";
  const { data } = await authClient.$fetch<{ clientId: string; nonce: string }>("/telegram/browser-sign-in", { method: "POST", body: {} });
  const login = telegramWindow().Telegram?.Login;
  if (!data || !login) return "failed";
  const answer = await new Promise<{ id_token?: string; declined?: boolean }>(resolve => {
    const heard = (type: string) => { if (type === "oauth_result_failed") done({ declined: true }); };
    const done = (value: { id_token?: string; declined?: boolean }) => { listeners.delete(heard); resolve(value); };
    listeners.add(heard);
    login.auth({ client_id: Number(data.clientId), nonce: data.nonce, scope: ["profile", "telegram:bot_access"] }, done);
  });
  if (answer.declined) return "declined";
  if (!answer.id_token) return "failed";
  const { error } = await signIn.social({ provider: "telegram", idToken: { token: answer.id_token, nonce: data.nonce } });
  return error ? "failed" : "signed-in";
}
