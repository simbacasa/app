/**
 * A fake Telegram Bot API for tests: stubs global fetch, records every call,
 * and lets a test script failures. Nothing ever reaches api.telegram.org.
 */
import { vi } from "vitest";

export interface FakeCall { method: string; params: Record<string, unknown> }
type Script = (call: FakeCall) => "timeout" | { ok: false; description: string; error_code?: number } | undefined;

export function fakeTelegram() {
  const calls: FakeCall[] = [];
  const messages = new Map<number, string>();
  let nextId = 1000;
  let script: Script = () => undefined;
  const fetchMock = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const href = String(url);
    if (!href.startsWith("https://api.telegram.org/bot")) throw new Error(`unexpected fetch ${href}`);
    const method = href.split("/").pop()!;
    const params = JSON.parse(String(init?.body ?? "{}"));
    const call = { method, params };
    calls.push(call);
    const scripted = script(call);
    if (scripted === "timeout") {
      // Telegram may well have acted on it: model the worst case for sends.
      if (method === "sendMessage") messages.set(nextId++, params.text);
      throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
    }
    if (scripted) return Response.json(scripted, { status: scripted.error_code ?? 400 });
    switch (method) {
      case "sendMessage": { const id = nextId++; messages.set(id, params.text); return Response.json({ ok: true, result: { message_id: id } }); }
      case "editMessageText": {
        if (!messages.has(params.message_id)) return Response.json({ ok: false, description: "Bad Request: message to edit not found" }, { status: 400 });
        if (messages.get(params.message_id) === params.text) return Response.json({ ok: false, description: "Bad Request: message is not modified" }, { status: 400 });
        messages.set(params.message_id, params.text); return Response.json({ ok: true, result: true });
      }
      case "deleteMessage": {
        if (!messages.delete(params.message_id)) return Response.json({ ok: false, description: "Bad Request: message to delete not found" }, { status: 400 });
        return Response.json({ ok: true, result: true });
      }
      default: return Response.json({ ok: true, result: true });
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls, messages,
    sends: () => calls.filter((c) => c.method === "sendMessage"),
    script: (s: Script) => { script = s; },
    /** The bot's messages to the group (excludes DMs). */
    groupMessages: (chatId: string) => calls.filter((c) => c.method === "sendMessage" && String(c.params.chat_id) === chatId),
  };
}
