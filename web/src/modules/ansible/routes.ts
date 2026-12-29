/**
 * Addresses of the Ansible pages (spec 0111, Lote U4): the project, the
 * environment, the tab and the item are in the path, with no query string.
 * Every name is encoded here and decoded with `decodeSegment`, so one with
 * `/`, `:` or a space opens straight from its address. Only names go into a
 * path: the value of a secret never does.
 */
import type { AnsibleSecret } from "../../lib/types.ts";
import { scopeValue, type Target } from "./ansible.ts";

/** Parts of a project, in the order of the tabs. A new part is a name here and its content in ProjectPage. */
export const MAIN_TABS = ["machines", "secrets", "keys", "doctor", "playbooks", "history"] as const;
/** The tools (spec 0113) share one tab of the project, so the bar never grows to ten; each still has its own address. */
export const TOOL_TABS = ["galaxy", "modules", "lint", "templates"] as const;
export type ToolTab = (typeof TOOL_TABS)[number];
export const PROJECT_TABS = [...MAIN_TABS, ...TOOL_TABS] as const;
export type ProjectTab = (typeof PROJECT_TABS)[number];
export const isTool = (tab: ProjectTab | undefined): tab is ToolTab => TOOL_TABS.some((entry) => entry === tab);

export const PROJECT_ROUTE = "/ansible/:project/:environment?/:tab?";
export const HOST_ROUTE = "/ansible/:project/:environment/machines/:host";
export const SECRET_ROUTE = "/ansible/:project/:environment/secrets/:secret";
export const SCOPED_SECRET_ROUTE = "/ansible/:project/:environment/secrets/:scope/:secret";

export const PLAYBOOK_ROUTE = "/ansible/:project/:environment/playbooks/:file";
export const RUN_ROUTE = "/ansible/:project/:environment/history/:run";
export const MODULE_ROUTE = "/ansible/:project/:environment/modules/:module";
export const TEMPLATE_ROUTE = "/ansible/:project/:environment/templates/:template";

/** Stands for what does not exist: the environment of a project without an inventory, and the scope of a secret outside of it. */
export const NONE = "-";

const path = (...parts: string[]) => `/ansible/${parts.map(encodeURIComponent).join("/")}`;

/** A project; it opens on the machines of its first environment. */
export const projectHref = (project: string) => path(project);
export const tabHref = ({ project, environment }: Target, tab: ProjectTab) => path(project, environment || NONE, tab);
export const hostHref = ({ project, environment }: Target, host: string) => path(project, environment, "machines", host);
/** A playbook by its path in the project, encoded as one part: `playbooks/site.yml` is `playbooks%2Fsite.yml`. */
export const playbookHref = ({ project, environment }: Target, file: string) => path(project, environment, "playbooks", file);
/** A run, going on or finished: the same address before and after its end. */
export const runHref = ({ project, environment }: Target, run: string) => path(project, environment, "history", run);
export const moduleHref = ({ project, environment }: Target, name: string) => path(project, environment || NONE, "modules", name);
export const templateHref = ({ project, environment }: Target, id: string) => path(project, environment, "templates", id);
export const secretScope = (secret: Pick<AnsibleSecret, "scope">) => (secret.scope ? scopeValue(secret.scope) : NONE);

/** A secret by its name; when another one of the environment has the same name, the scope comes before it. */
export function secretHref({ project, environment }: Target, secret: Pick<AnsibleSecret, "name" | "scope">, all: ReadonlyArray<Pick<AnsibleSecret, "name">>): string {
  const repeated = all.filter((entry) => entry.name === secret.name).length > 1;
  return path(project, environment, "secrets", ...(repeated ? [secretScope(secret)] : []), secret.name);
}
