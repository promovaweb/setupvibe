/**
 * Real time of the API (spec 0031): WebSocket /api/v1/live and SSE
 * /api/v1/events with the topics stats and operations, client limit,
 * origin check before the upgrade and closing on a revoked credential.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { API_KEY, KEY_DIGEST, SESSION_COOKIE, SESSION_TOKEN, startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
const sockets: WebSocket[] = [];
afterEach(async () => {
  for (const ws of sockets.splice(0)) {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
  }
  await fx?.stop();
  fx = undefined;
});

function socket(f: ApiFixture, headers: Record<string, string> = { Cookie: SESSION_COOKIE }): { ws: WebSocket; messages: any[]; opened: Promise<void>; closed: Promise<number> } {
  const ws = new WebSocket(`${f.url.replace("http", "ws")}/api/v1/live`, { headers } as unknown as string[]);
  sockets.push(ws);
  const messages: any[] = [];
  ws.onmessage = (event) => messages.push(JSON.parse(String(event.data)));
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error("socket error"));
  });
  const closed = new Promise<number>((resolve) => (ws.onclose = (event) => resolve(event.code)));
  return { ws, messages, opened, closed };
}

/** Reads SSE frames from a streaming response until `stop` says so. */
async function readSse(response: Response, stop: (text: string) => boolean, ms = 3000): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const end = Date.now() + ms;
  while (!stop(text) && Date.now() < end) {
    const chunk = await Promise.race([reader.read(), Bun.sleep(Math.max(1, end - Date.now())).then(() => undefined)]);
    if (!chunk || chunk.done) break;
    text += decoder.decode(chunk.value);
  }
  await reader.cancel().catch(() => {});
  return text;
}

describe("API real time", () => {
  // SPECSFY: SPEC-0031 AC-014 US-004 FR-007 FR-008
  test("AC-014 WebSocket assina stats e operations e recebe os eventos da operação com seq crescente", async () => {
    fx = await startApiFixture({ edition: "server" });
    const client = socket(fx);
    await client.opened;
    client.ws.send(JSON.stringify({ type: "subscribe", topics: ["stats", "operations"] }));
    await Bun.sleep(50);
    fx.live.push({ cpu: 33 });
    await until(() => client.messages.some((m) => m.topic === "stats"));
    const stats = client.messages.find((m) => m.topic === "stats");
    expect(stats.at).toBeTruthy();
    expect(stats.data.cpu).toBe(33);
    const planned = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["docker"], dry_run: true } });
    const run = await fx.call("POST", "/api/v1/operations", { body: { command: ["install"], args: ["docker"], confirm: true, plan_id: planned.json.data.id } });
    const id = run.json.data.id;
    await until(() => client.messages.some((m) => m.topic === "operations" && m.data.id === id && m.data.result));
    const events = client.messages.filter((m) => m.topic === "operations" && m.data.id === id);
    const seqs = events.map((m) => m.data.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
    const last = events.at(-1);
    expect(last.data.status).toBe("succeeded");
    expect(last.data.result.ok).toBe(true);
  });

  // SPECSFY: SPEC-0031 AC-015 US-004 FR-008 NFR-002
  test("AC-015 SSE começa com retry 5000, entrega event stats em até 2 s e manda keepalive", async () => {
    fx = await startApiFixture({ keepaliveMs: 100 });
    const response = await fetch(`${fx.url}/api/v1/events?topics=stats,operations`, { headers: { Cookie: SESSION_COOKIE } });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const started = Date.now();
    setTimeout(() => fx?.live.push({ cpu: 44 }), 50);
    const text = await readSse(response, (t) => t.includes("event: stats") && t.includes("\n:"), 2500);
    expect(text.startsWith("retry: 5000")).toBe(true);
    expect(text).toContain("event: stats");
    expect(Date.now() - started).toBeLessThan(2000);
    const data = text.split("\n").find((l) => l.startsWith("data: ") && l.includes('"cpu"'))!;
    expect(JSON.parse(data.slice(6)).data.cpu).toBe(44);
    expect(text).toMatch(/\n: ?keepalive/);
  });

  // SPECSFY: SPEC-0031 AC-016 US-004 US-005 FR-008 NFR-003
  test("AC-016 upgrade sem credencial, origem estranha, 33º cliente e chave revogada", async () => {
    fx = await startApiFixture({ revalidateMs: 100 });
    const anonymous = await fetch(`${fx.url}/api/v1/live`, { headers: { Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" } });
    expect(anonymous.status).toBe(401);
    expect(((await anonymous.json()) as any).error.code).toBe("session_required");
    const foreign = await fetch(`${fx.url}/api/v1/live`, { headers: { Cookie: SESSION_COOKIE, Origin: "http://evil.example", Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" } });
    expect(foreign.status).toBe(403);
    expect(((await foreign.json()) as any).error.code).toBe("cross_origin");
    const keyed = socket(fx, { Authorization: `Bearer ${API_KEY}` });
    await keyed.opened;
    const others = Array.from({ length: 31 }, () => socket(fx!));
    await Promise.all(others.map((o) => o.opened));
    const over = await fetch(`${fx.url}/api/v1/live`, { headers: { Cookie: SESSION_COOKIE, Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" } });
    expect(over.status).toBe(503);
    const body = await over.text();
    expect(JSON.parse(body).error.code).toBe("too_many_clients");
    fx.guard.keys.clear();
    const started = Date.now();
    expect(await keyed.closed).toBe(4401);
    expect(Date.now() - started).toBeLessThan(5000);
    for (const text of [body]) for (const secret of [SESSION_TOKEN, API_KEY, KEY_DIGEST]) expect(text).not.toContain(secret);
  });
});
