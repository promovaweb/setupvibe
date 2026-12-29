/**
 * Mockup data for the Ansible screens (spec 0109): the projects `infra` (two
 * environments, six machines, one of them at `staycloud`), `loja`, still
 * without a key, and `antigo`, whose folder is gone. The mockup shell answers
 * the reads, the plans and the results from the sample.
 */
import { ansibleCut, ansibleGalaxy, ansibleInfra, ansibleLoja, ansiblePartialRun, ansibleRunId, ansibleSample, ansibleWithKey, type AnsibleSample } from "../../web/tests/modules/fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

const shell = (path: string, variant: "default" | "empty" | "error", context: MockupDataContext) => buildWorld("ansible", path, variant, context.seed ?? DEFAULT_SEED, { edition: "server" });
const failing = (): AnsibleSample => ansibleSample({ fails: { projects: { status: 500, code: "generic_error" }, all: { status: 500, code: "generic_error" } } });

interface IndexSample {
  world: MockupWorldData;
  ansible: AnsibleSample;
}

export function index(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  return { world: shell("/ansible", variant, context), ansible: variant === "error" ? failing() : variant === "empty" ? ansibleSample({ projects: [] }) : ansibleSample() };
}

/** The other states of a project, by the name `?show=` takes. */
export type ProjectState = "no-lint" | "galaxy-empty" | "galaxy-offline" | "no-ansible" | "missing-key" | "wrong-key" | "cut-rotation" | "gone" | "no-inventory";

interface ProjectSample extends IndexSample {
  /** Project the page opens. */
  project: string;
  states: Record<ProjectState, { ansible: AnsibleSample; project: string }>;
}

export function project(rawVariant = "default", context: MockupDataContext = {}): ProjectSample {
  const variant = normalizeVariant(rawVariant);
  const bare = ansibleInfra();
  bare.detail = { ...bare.detail, environments: [] };
  bare.environments = [];
  const cut = ansibleWithKey("producao", { rotationPending: true });
  const infra = (ansible: AnsibleSample) => ({ ansible, project: "infra" });
  return {
    world: shell("/ansible/infra", variant, context),
    ansible: variant === "error" ? failing() : variant === "empty" ? ansibleSample({ projects: [ansibleLoja()] }) : ansibleSample(),
    project: variant === "empty" ? "loja" : "infra",
    states: {
      "no-lint": infra(ansibleSample({ lintInstalled: false })),
      "galaxy-empty": infra(ansibleSample({ galaxy: [] })),
      "galaxy-offline": infra(ansibleSample({ galaxyOffline: true })),
      "no-ansible": infra(ansibleSample({ installed: false })),
      "missing-key": infra(ansibleWithKey("producao", { state: "missing", stored: false, exportedAt: null })),
      "wrong-key": infra(ansibleWithKey("producao", { state: "wrong", locked: ["inventory/producao/group_vars/web/vault.yml"] })),
      "cut-rotation": infra(cut),
      gone: { ansible: ansibleSample(), project: "antigo" },
      "no-inventory": infra(ansibleSample({ projects: [bare] })),
    },
  };
}

/** One playbook (spec 0110): `empty` is one that reaches no machine, and `error` a file that cannot be read. */
export function playbook(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  const sample = ansibleSample();
  if (variant === "empty") sample.projects[0]!.playbooks![0]!.hosts = [];
  const file = variant === "error" ? "antigo.yml" : "site.yml";
  return { world: shell(`/ansible/infra/producao/playbooks/${file}`, variant, context), ansible: sample };
}

/** One module (spec 0113): `empty` is one of a collection that is not installed. */
export function module(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  const name = variant === "empty" ? "ansible.posix.mount" : "ansible.builtin.copy";
  return { world: shell(`/ansible/infra/producao/modules/${name}`, variant, context), ansible: variant === "error" ? ansibleSample({ fails: { module: { status: 500, code: "generic_error" } } }) : ansibleSample() };
}

/** One template (spec 0113): `empty` is the one of the people of the team, still with nobody. */
export function template(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  const id = variant === "empty" ? "team-access" : "vps-setup";
  const installed = ansibleGalaxy().map((item) => (item.missing ? { ...item, version: "2.1.0", missing: false } : item));
  return { world: shell(`/ansible/infra/producao/templates/${id}`, variant, context), ansible: variant === "error" ? ansibleSample({ fails: { template: { status: 500, code: "generic_error" } } }) : ansibleSample({ galaxy: installed }) };
}

/** The other states of a run, by the name `?show=` takes. */
export type RunState = "running" | "succeeded" | "simulated" | "cancelled" | "timed-out" | "interrupted" | "adhoc";

interface RunSample extends IndexSample {
  /** Address of the run of each state. */
  states: Record<RunState, string>;
}

/** One run (spec 0110): a partial failure by default, `empty` for one that is not in the history. */
export function run(rawVariant = "default", context: MockupDataContext = {}): RunSample {
  const variant = normalizeVariant(rawVariant);
  const at = (n: number) => `/ansible/infra/producao/history/${ansibleRunId(n)}`;
  const sample = variant === "error" ? ansibleSample({ fails: { run: { status: 500, code: "generic_error" } } }) : ansibleSample();
  sample.runs!.unshift(ansibleCut(ansiblePartialRun({ id: ansibleRunId(50) }), 6));
  return {
    world: shell(at(variant === "empty" ? 99 : 7), variant, context),
    ansible: sample,
    states: { running: at(50), succeeded: at(3).replace("producao", "homologacao"), simulated: at(5), cancelled: at(6), "timed-out": at(2), interrupted: at(1), adhoc: at(4) },
  };
}
