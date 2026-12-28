/**
 * What the stories of Ansible share (spec 0109): the service of the module in
 * memory, from the sample of the tests. It answers the reads, the routes that
 * take a value and the operations of the module, and leaves the rest to the
 * service of the shared decorator. No story reaches the network.
 */
import { useState, type ReactNode } from "react";
import type { Decorator } from "@storybook/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ansibleOutcome, ansiblePlan, ansibleRoute, ansibleSample, type AnsibleSample } from "../../../tests/modules/fixtures.ts";

export interface AnsibleStory {
  sample?: AnsibleSample;
  /** Address of the page, with its query. */
  at?: string;
  /** Reads that never answer. */
  loading?: boolean;
  /** Words of a plan the command refused. */
  refuse?: string;
  /** The run does not end. */
  holding?: boolean;
}
const answer = (data: unknown, status = 200) => new Response(JSON.stringify({ ok: true, data }), { status, headers: { "Content-Type": "application/json" } });

function respond({ sample = ansibleSample(), loading, refuse, holding }: AnsibleStory, ran: { body?: any }, raw: string, init?: RequestInit): Promise<Response> | undefined {
  const url = new URL(raw, "http://story.local");
  const method = (init?.method ?? "GET").toUpperCase();
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const found = ansibleRoute(sample, method, url.pathname, url.searchParams, body);
  if (found) {
    if (loading) return new Promise(() => undefined);
    const { status, data, ...error } = found;
    return Promise.resolve(status < 400 ? answer(data, status) : new Response(JSON.stringify({ ok: false, error }), { status, headers: { "Content-Type": "application/json" } }));
  }
  if (method === "POST" && url.pathname === "/api/v1/operations" && body.command?.[0] === "ansible") {
    if (body.dry_run) {
      if (refuse) return Promise.resolve(answer({ id: "plan-1", status: "failed", plan: null, result: { ok: false, error: { code: 2, message: refuse } }, expires_at: null }, 201));
      const { preview, data } = ansiblePlan(sample, body.command, body.args, body.options);
      return Promise.resolve(answer({ id: "plan-1", status: "planned", plan: { preview, data }, expires_at: "2026-12-28T23:59:59.000Z" }, 201));
    }
    ran.body = body;
    return Promise.resolve(answer({ id: "run-ansible", mode: "run", status: "running", events: [] }, 202));
  }
  if (method === "GET" && url.pathname === "/api/v1/operations/run-ansible") {
    return Promise.resolve(answer(holding ? { id: "run-ansible", status: "running", events: [] } : { id: "run-ansible", events: [], ...ansibleOutcome(sample, ran.body.command, ran.body.args, ran.body.options) }));
  }
  return undefined;
}

function install(story: AnsibleStory): void {
  // The shared decorator already put its own service there, and takes both away when the story ends.
  const before = globalThis.fetch;
  const ran: { body?: any } = {};
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => respond(story, ran, typeof input === "string" ? input : input instanceof URL ? input.href : input.url, init) ?? before(input as RequestInfo, init)) as typeof fetch;
}

function Service({ story, children }: { story: AnsibleStory; children: ReactNode }) {
  useState(() => install(story));
  const [{ hook, searchHook }] = useState(() => {
    const [path = "/ansible", searchPath = ""] = (story.at ?? "/ansible/infra").split("?");
    return memoryLocation({ path, searchPath });
  });
  return (
    <Router hook={hook} searchHook={searchHook}>
      <div className="flex flex-col gap-gutter">{children}</div>
    </Router>
  );
}

/** The decorators of a story of the module, at an address and with a sample. */
export function inAnsible(story: AnsibleStory = {}): Decorator[] {
  return [
    (Story) => (
      <Service story={story}>
        <Story />
      </Service>
    ),
    withMockService({ edition: "server" }),
  ];
}
export const production = { project: "infra", environment: "producao" };
export const staging = { project: "infra", environment: "homologacao" };
export const places = { groups: ["app", "web", "db", "staycloud"], hosts: ["db-01", "vps-01", "web-01", "web-02"] };
