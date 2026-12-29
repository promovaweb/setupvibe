/**
 * The calls of Ansible to the service (spec 0109). They live in the module and
 * not in lib/api.ts, so they load with its pages and not with the first screen.
 *
 * A value, a key and a phrase leave the page only in `setSecret`, `setKey` and
 * `keyFile`, in the body, never in an operation.
 */
import { request } from "../../lib/api.ts";
import type { AnsibleKeyAccepted, AnsibleKeyExported, AnsibleNewSecret, AnsibleProjectsData, AnsibleReads, AnsibleRun, AnsibleSecretChange } from "../../lib/types.ts";

const at = (project: string, ...rest: string[]) => ["/ansible/projects", ...[project, ...rest].map(encodeURIComponent)].join("/");

export const CALLS = {
  projects: () => request<AnsibleProjectsData>("GET", "/ansible/projects"),
  /** One read of a project, by the last part of its address. */
  read: <K extends keyof AnsibleReads>(project: string, resource: K, params: Record<string, string> = {}) =>
    request<AnsibleReads[K]>("GET", `${at(project)}${resource === "project" ? "" : `/${resource}`}?${new URLSearchParams(params)}`),
  /** One run of the history with its events, by its id. */
  run: (id: string) => request<{ run: AnsibleRun }>("GET", `/ansible/runs/${encodeURIComponent(id)}`),
  setSecret: (project: string, name: string, body: AnsibleNewSecret) => request<AnsibleSecretChange>("PUT", at(project, "secrets", name), { body }),
  setKey: (project: string, environment: string, body: { key: string; dry_run?: boolean }) => request<AnsibleKeyAccepted>("PUT", at(project, "keys", environment), { body }),
  keyFile: <K extends "export" | "import">(project: string, environment: string, action: K, body: { path: string; passphrase?: string; allow_in_repo?: boolean; dry_run?: boolean }) =>
    request<K extends "export" ? AnsibleKeyExported : AnsibleKeyAccepted>("POST", at(project, "keys", environment, action), { body }),
};
export type AnsibleCalls = typeof CALLS;
