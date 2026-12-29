/**
 * Ansible ad-hoc command execution (spec 0110, FR-005).
 *
 * Plans an ad-hoc run with `ansible <target> --list-hosts` (never connecting),
 * validates module, target and arguments against secrets and option injection,
 * and runs through `executeRecorded`, which keeps every run in the history.
 */
import { error } from "../core/app/errors.ts";
import { identityWarnings } from "./connect.ts";
import { holdsSecretInArgs } from "./guard.ts";
import { EnvironmentFiles, sourceArgs } from "./inventory.ts";
import { requireProject, resolveEnvironment, type AnsibleEnvironment, type AnsibleProject } from "./projects.ts";
import {
  executeRecorded,
  parseListHosts,
  resolveActor,
  validateTimeoutSeconds,
  type ExecutionCallbacks,
  type ExecutionResult,
  type PlaybookDeps,
} from "./playbooks.ts";
import { ansibleFailure, runAnsible } from "./run.ts";

export const DEFAULT_ADHOC_MODULE = "command";

export interface AdhocOptions {
  module?: string;
  args?: string;
  timeoutSeconds?: number;
  actor?: string;
}

export interface AdhocPlan {
  project: string;
  environment: string;
  target: string;
  module: string;
  args: string | null;
  hosts: string[];
  hostCount: number;
  timeoutSeconds: number;
  warnings: string[];
  actor: string;
}

/** Validates an ad-hoc host pattern, refusing file reads (`@file`) and leading hyphens. */
export function validateAdhocTarget(target: string): string {
  if (!target || target.startsWith("-") || !/^[\w.*:,!&~[\]-]+$/.test(target)) {
    throw error.usage(`Invalid target "${target}". Use machines or groups, such as all, web or web-01 (no leading hyphen or @file).`, { field: "target" });
  }
  return target;
}

/** Validates an Ansible module name (plain or FQCN), refusing leading hyphens. */
export function validateModuleName(module: string): string {
  if (!module || module.startsWith("-") || !/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(module)) {
    throw error.usage(`Invalid --module "${module}". Use a module name such as command, service or ansible.builtin.ping.`, { option: "--module" });
  }
  return module;
}

/** Plans an ad-hoc command without connecting to any host. */
export async function planAdhoc(
  project: AnsibleProject,
  environment: AnsibleEnvironment,
  rawTarget: string,
  options: AdhocOptions = {},
  deps: PlaybookDeps = {},
): Promise<AdhocPlan> {
  const target = validateAdhocTarget(rawTarget);
  const module = validateModuleName(options.module ?? DEFAULT_ADHOC_MODULE);
  const timeoutSeconds = validateTimeoutSeconds(options.timeoutSeconds);
  const args = options.args !== undefined && options.args !== "" ? options.args : null;

  if (args !== null && holdsSecretInArgs(args, { project: project.name, environment: environment.name }, deps)) {
    throw error.usage("The value of --args looks like or contains a secret and cannot be passed on the command line. Store it encrypted with ansible secret set instead.", { option: "--args" });
  }

  const files = new EnvironmentFiles(project, environment);
  const listRes = await runAnsible(
    "ansible",
    [target, ...sourceArgs(environment), "--list-hosts"],
    { project: project.name, path: project.path, environment: environment.name },
    { masker: files.masker },
    deps,
  );
  if (listRes.code !== 0) {
    if (/no hosts matched|could not match supplied host pattern/i.test(`${listRes.stderr}\n${listRes.stdout}`)) {
      throw error.notFound(`No machine of ${environment.name} matches "${target}".`, { reason: "no-hosts", target });
    }
    throw ansibleFailure(`Could not resolve target "${target}"`, listRes);
  }
  const hosts = parseListHosts(listRes.stdout);
  if (!hosts.length) {
    throw error.notFound(`No machine of ${environment.name} matches "${target}".`, { reason: "no-hosts", target });
  }

  return {
    project: project.name,
    environment: environment.name,
    target,
    module,
    args,
    hosts,
    hostCount: hosts.length,
    timeoutSeconds,
    warnings: identityWarnings(project, [files]).map((w) => w.message),
    actor: resolveActor(options.actor, deps),
  };
}

/** Runs a planned ad-hoc command via `streamAnsible` and records it in `ansible_runs`. */
export async function executeAdhoc(
  plan: AdhocPlan,
  callbacks: ExecutionCallbacks = {},
  deps: PlaybookDeps = {},
): Promise<ExecutionResult> {
  const project = requireProject(plan.project, deps);
  const environment = resolveEnvironment(project, plan.environment);
  const files = new EnvironmentFiles(project, environment);

  const argv: string[] = [plan.target, ...sourceArgs(environment), "-m", plan.module];
  if (plan.args !== null) argv.push(`--args=${plan.args}`);

  return executeRecorded(
    {
      program: "ansible",
      args: argv,
      project,
      environment,
      masker: files.masker,
      timeoutSeconds: plan.timeoutSeconds,
      row: {
        kind: "adhoc",
        target: plan.module,
        playbookHash: null,
        options: { pattern: plan.target, module: plan.module, args: plan.args, timeoutSeconds: plan.timeoutSeconds },
        actor: plan.actor,
        parentRunId: null,
      },
    },
    callbacks,
    deps,
  );
}
