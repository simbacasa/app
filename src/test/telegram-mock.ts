/**
 * A fake Telegram Bot API for tests: stubs global fetch, records every call,
 * and lets a test script failures. Nothing ever reaches api.telegram.org.
 */
import { vi } from "vitest";

export interface FakeCall { method: string; params: Record<string, unknown> }
type Script = (call: FakeCall) => "timeout" | { ok: false; description: string; error_code?: number; parameters?: { retry_after: number } } | undefined;

export function fakeTelegram() {
  const calls: FakeCall[] = [];
  const messages = new Map<number, string>();
  const chats = new Map<number, string>();
  let nextId = 1000;
  function addMessage(params: Record<string, unknown>) {
    const id = nextId++;
    messages.set(id, String(params.text));
    chats.set(id, String(params.chat_id));
    return id;
  }
  let script: Script = () => undefined;
  let answer: (call: FakeCall) => unknown = () => undefined;
  const r2Deletes: string[] = [];
  let r2Fails = false;
  const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const href = String(url instanceof Request ? url.url : url);
    if (href.includes(".r2.cloudflarestorage.com/")) {
      // Fake R2 (S3 API): record deletes of stored files.
      if (r2Fails) return new Response("AccessDenied", { status: 403 }); // 5xx would be retried by aws4fetch
      r2Deletes.push(new URL(href).pathname.slice(1));
      return new Response(null, { status: 204 });
    }
    if (!href.startsWith("https://api.telegram.org/bot")) throw new Error(`unexpected fetch ${href}`);
    const method = href.split("/").pop()!;
    const params = JSON.parse(String(init?.body ?? "{}"));
    const call = { method, params };
    calls.push(call);
    const scripted = script(call);
    if (scripted === "timeout") {
      // Telegram may well have acted on it: model the worst case for sends.
      if (method === "sendMessage") addMessage(params);
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    }
    if (scripted) return Response.json(scripted, { status: scripted.error_code ?? 400 });
    const result = answer(call);
    if (result !== undefined) return Response.json({ ok: true, result });
    switch (method) {
      case "sendMessage": { const id = addMessage(params); return Response.json({ ok: true, result: { message_id: id } }); }
      case "editMessageText": {
        if (chats.get(params.message_id) !== String(params.chat_id) || !messages.has(params.message_id)) return Response.json({ ok: false, description: "Bad Request: message to edit not found" }, { status: 400 });
        if (messages.get(params.message_id) === params.text) return Response.json({ ok: false, description: "Bad Request: message is not modified" }, { status: 400 });
        messages.set(params.message_id, params.text); return Response.json({ ok: true, result: true });
      }
      case "deleteMessage": {
        if (chats.get(params.message_id) !== String(params.chat_id) || !messages.delete(params.message_id)) return Response.json({ ok: false, description: "Bad Request: message to delete not found" }, { status: 400 });
        return Response.json({ ok: true, result: true });
      }
      default: return Response.json({ ok: true, result: true });
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls, messages, r2Deletes,
    failR2: (fail: boolean) => { r2Fails = fail; },
    sends: () => calls.filter((c) => c.method === "sendMessage"),
    script: (s: Script) => { script = s; },
    /** What a successful call returns, for methods where it matters. */
    answer: (a: typeof answer) => { answer = a; },
    /** The bot's messages to the group (excludes DMs). */
    groupMessages: (chatId: string) => calls.filter((c) => c.method === "sendMessage" && String(c.params.chat_id) === chatId),
  };
}
