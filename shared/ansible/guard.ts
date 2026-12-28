/**
 * Check of a text before it is recorded (spec 0109, NFR-001): the operations of
 * the API and the calls of the MCP are stored with their arguments, so a value
 * that is a secret has to be refused before the command sees it.
 */
import { EnvironmentFiles } from "./inventory.ts";
import { listProjects, projectExists, readEnvironments } from "./projects.ts";
import { environmentKey, type AnsibleDeps } from "./run.ts";
import { formatOf } from "./scan.ts";

/** Shorter texts are too common to say that they are a secret; `ansible var set` uses the same limit. */
const MIN_LENGTH = 8;

/**
 * True when a text is a known format of secret, or has a secret or a key of the
 * project. Without a known project or environment, it looks at all of them.
 */
export function holdsSecret(text: string, where: { project?: string; environment?: string } = {}, deps: AnsibleDeps = {}): boolean {
  if (formatOf(text)) return true;
  if (text.length < MIN_LENGTH) return false;
  const narrow = <T extends { name: string }>(all: T[], name: string | undefined) => (all.some((x) => x.name === name) ? all.filter((x) => x.name === name) : all);
  return narrow(listProjects(deps).filter(projectExists), where.project).some((project) => {
    const { environments } = readEnvironments(project.path);
    if (environments.some((e) => { const key = environmentKey(project.name, e.name); return key !== undefined && text.includes(key); })) return true;
    return narrow(environments, where.environment).some((environment) => new EnvironmentFiles(project, environment).masker.text(text) !== text);
  });
}
