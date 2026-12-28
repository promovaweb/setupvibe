/**
 * Mockup data for the Ansible screens (spec 0109): the projects `infra` (two
 * environments, six machines, one of them at `staycloud`), `loja`, still
 * without a key, and `antigo`, whose folder is gone. The mockup shell answers
 * the reads, the plans and the results from the sample.
 */
import { ansibleInfra, ansibleLoja, ansibleSample, ansibleWithKey, type AnsibleSample } from "../../web/tests/modules/fixtures.ts";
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
export type ProjectState = "no-ansible" | "missing-key" | "wrong-key" | "cut-rotation" | "gone" | "no-inventory";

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
      "no-ansible": infra(ansibleSample({ installed: false })),
      "missing-key": infra(ansibleWithKey("producao", { state: "missing", stored: false, exportedAt: null })),
      "wrong-key": infra(ansibleWithKey("producao", { state: "wrong", locked: ["inventory/producao/group_vars/web/vault.yml"] })),
      "cut-rotation": infra(cut),
      gone: { ansible: ansibleSample(), project: "antigo" },
      "no-inventory": infra(ansibleSample({ projects: [bare] })),
    },
  };
}

