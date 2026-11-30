import "../../desktop/src/edition.ts";
/**
 * Estados pouco cobertos das telas do SetupVibe: a linha de cada item no
 * inventário (instalado, desatualizado, com falha, marcado), o filtro vazio,
 * as ações bloqueadas, o plano com confirmação e o resultado de instalar ou
 * remover, a falha por sudo e por código de saída, o checklist do usuário, as
 * correções do Doctor e os logs vazios ou com falha.
 *
 * O inventário Desktop depende de um sistema Linux. Para o cenário ser o mesmo
 * em qualquer host, só os testes de inventário trocam `detectSystem` por um
 * Debian fixo e restauram o valor original depois de cada teste. As demais
 * telas rodam sem simulação, com asserções que valem em Linux, macOS e
 * Windows.
 *
 * O CLI é trocado por um executor falso (`Bun.spawn` restaurado no fim do
 * teste): nenhum teste instala nada, escreve fora do diretório temporário ou
 * chama a rede. As variáveis de ambiente que o teste altera são guardadas no
 * início e devolvidas ao valor anterior no fim, mesmo quando o teste falha.
 */
import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { tmpdir } from "node:os";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import desktopJson from "../../desktop/inventory.json";
import type { Inventory } from "../inventory.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as homeSystem from "../system/home.ts";
import * as accessSystem from "../system/private-access.ts";
import * as model from "../tui/model.ts";
import { inventoryModel, userChecklist } from "../tui/model.ts";
import type { SelectedItem } from "../ops/inventory-ops.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { checklistText } from "../tui/screens.ts";

const inventory = desktopJson as Inventory;
const version = (id: string) => inventory.items.find((i) => i.id === id)!.version;

/** Debian fixo do inventário Desktop: o mesmo cenário em qualquer host. */
const DEBIAN: DetectedSystem = {
  system: "debian",
  id: "debian",
  name: "Debian GNU/Linux 13 (trixie)",
  version: "13",
  arch: "x64",
  wsl: false,
  headless: true,
  publicIp: false,
  variant: "remote-headless",
  distro: { distro: "debian", codename: "trixie" },
};

/** Variáveis que os testes alteram; os valores anteriores voltam no fim. */
const ENV_KEYS = [HOME_VARIABLE, "SETUPVIBE_LANG", "PATH"] as const;
const savedEnv: Record<string, string | undefined> = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

/** Devolve cada variável ao valor que tinha antes do arquivo de teste. */
function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

interface Harness {
  dir: string;
  setup: TestRendererSetup;
  closed: Promise<void>;
  frame: () => string;
  press: (key: string) => Promise<void>;
  escape: () => Promise<void>;
  stop: () => Promise<void>;
}

/** Monta a TUI num diretório de dados temporário e devolve os controles do teste. */
async function harness(options: { language: "pt-BR" | "en"; initialTab?: string; prepare?: (dir: string) => void; width?: number; height?: number }): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), "sv-estados-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = options.language;
  options.prepare?.(dir);
  const setup = await createTestRenderer({ width: options.width ?? 140, height: options.height ?? 40 });
  const closed = mountTui(setup.renderer, { initialTab: options.initialTab });
  await setup.renderOnce();
  return {
    dir,
    setup,
    closed,
    frame: () => setup.captureCharFrame(),
    press: async (key) => {
      setup.mockInput.pressKey(key);
      await setup.renderOnce();
    },
    escape: async () => {
      setup.mockInput.pressEscape();
      await Bun.sleep(60);
      await setup.renderOnce();
    },
    stop: async () => {
      setup.renderer.destroy();
      await closed.catch(() => undefined);
      rmSync(dir, { recursive: true, force: true });
      restoreEnv();
    },
  };
}

/** Grava um arquivo de estado que as telas leem ao montar. */
function state(dir: string, file: string, data: unknown): void {
  writeFileSync(join(dir, file), JSON.stringify(data));
}

interface FakeResult {
  code: number;
  out: string;
}

/**
 * Substitui `Bun.spawn` enquanto o teste conduz as telas. O `handler` recebe o
 * argv montado pela tela e devolve o código de saída e o stdout do CLI falso.
 */
function fakeCli(handler: (argv: string[]) => FakeResult) {
  const real = Bun.spawn;
  const calls: string[][] = [];
  const bun = Bun as unknown as { spawn: unknown };
  bun.spawn = (argv: string[]) => {
    calls.push(argv);
    const result = handler(argv);
    return { stdout: new Response(result.out).body, exited: Bun.sleep(5).then(() => result.code) };
  };
  return {
    calls,
    restore: () => {
      bun.spawn = real;
    },
  };
}

/** Espera a promessa do CLI falso e a atualização da tela. */
async function settle(h: Harness, ms = 40): Promise<void> {
  await Bun.sleep(ms);
  await h.setup.renderOnce();
}

const isDryRun = (argv: string[]) => argv.includes("--dry-run");

describe("inventário: estados de linha, seleção e detalhes", () => {
  let h: Harness;
  const selection: SelectedItem[] = [
    { id: "node", version: version("node"), status: "ok" },
    { id: "python", version: "1.0.0", status: "ok" },
    { id: "uv", version: version("uv"), status: "fail" },
  ];

  test("instalado, com falha, desatualizado e marcado aparecem com o sinal certo", async () => {
    const system = spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    h = await harness({
      language: "pt-BR",
      initialTab: "inventory",
      prepare: (dir) => state(dir, "selection.json", { schemaVersion: 1, items: selection }),
    });
    try {
      await h.press("l");
      const frame = h.frame();
      expect(system).toHaveBeenCalled();
      expect(frame).toContain("Linguagens");
      expect(frame).toContain("Node.js");
      // Etiqueta de cada estado: instalado, com falha e desatualizado.
      expect(frame).toContain("● instalado");
      expect(frame).toContain("✗ falhou");
      expect(frame).toContain("↑ desatualizado");
      // A versão instalada difere da fixada: a linha mostra a seta entre as duas.
      expect(frame).toContain("1.0.0 → 3.14.10");
      // Resumo da categoria e totais da barra de estado contam os três estados.
      expect(frame).toMatch(/● 1 instalados/);
      expect(frame).toMatch(/↑ 1 desatualizados/);
      expect(frame).toMatch(/✗ 1 falhou/);

      // Detalhe do primeiro item: versão fixada, método, estado e site.
      expect(frame).toContain("24.22.3 (exact)");
      expect(frame).toContain("mise node");
      expect(frame).toContain("https://nodejs.org/");

      // Andar até o item desatualizado mostra a versão instalada dele.
      await h.press("j");
      const python = h.frame();
      expect(python).toContain("Python");
      expect(python).toContain("1.0.0");
      expect(python).toContain("desatualizado");

      // Espaço marca o item selecionado; a contagem aparece no título.
      await h.press(" ");
      expect(h.frame()).toMatch(/1 marcados/);

      // Espaço de novo desmarca.
      await h.press(" ");
      expect(h.frame()).not.toMatch(/\d+ marcados/);
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("inventário: filtro vazio e ações bloqueadas", () => {
  let h: Harness;
  test("filtro sem itens, item não marcável e instalar sem seleção não executam nada", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const fake = fakeCli(() => ({ code: 0, out: "{}" }));
    h = await harness({ language: "en", initialTab: "inventory" });
    try {
      // Categoria Sistema: o primeiro item (build-deps) é só do init e não pode ser marcado.
      await h.press(" ");
      expect(h.frame()).not.toMatch(/\d+ marked/);

      // Instalar sem nada selecionado apenas avisa; o CLI não é chamado.
      await h.press("i");
      expect(h.frame()).toContain("Nothing to do: mark items with space.");
      expect(h.frame()).not.toContain("Plan ·");

      await h.press("r");
      expect(h.frame()).toContain("Nothing to do: mark items with space.");
      expect(fake.calls).toHaveLength(0);

      // Ciclo de filtros (todos → para instalar → instalados → com problema):
      // sem falha nem atraso, a lista fica vazia.
      await h.press("s");
      await h.press("s");
      await h.press("s");
      const empty = h.frame();
      expect(empty).toContain("with problems");
      expect(empty).toContain("no item in this filter; s switches it");
      expect(empty).toMatch(/0\/\d+ · with problems/);

      // s volta para todos e a lista aparece de novo.
      await h.press("s");
      expect(h.frame()).toContain("build-deps");

      // a marca tudo o que ainda pode ser instalado; de novo, limpa.
      await h.press("a");
      expect(h.frame()).toMatch(/[1-9]\d* marked/);
      await h.press("a");
      expect(h.frame()).not.toMatch(/[1-9]\d* marked/);

      // j/k e g/end andam e limitam a seleção sem sair da lista.
      await h.press("j");
      await h.press("k");
      await h.press("end");
      await h.press("g");
      await h.press("tab");
      await h.press("tab");
      await h.press("h");
      await h.press("l");
      expect(h.frame()).toContain("System");
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 30_000);
});

describe("inventário: plano, confirmação e resultado", () => {
  let h: Harness;
  test("o primeiro i mostra o plano, o segundo executa; sudo e falha voltam como mensagem", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const dry = JSON.stringify({ data: { steps: [{ description: "Install Node.js" }, { description: "Verify node" }, { id: "link" }] } });
    const codes = [0, 13, 7];
    let exec = 0;
    const fake = fakeCli((argv) => (isDryRun(argv) ? { code: 0, out: dry } : { code: codes[exec++]!, out: "{}" }));
    h = await harness({ language: "en", initialTab: "inventory" });
    try {
      await h.press("l");
      await h.press(" ");
      expect(h.frame()).toMatch(/1 marked/);

      // Primeira tecla: só o plano, com os passos e a dica de confirmação.
      await h.press("i");
      await settle(h);
      const plan = h.frame();
      expect(plan).toContain("Plan · install node");
      expect(plan).toContain("3 step(s)");
      expect(plan).toContain("• Install Node.js");
      expect(plan).toContain("Press i again to install; any other key cancels.");
      expect(fake.calls[0]!.slice(-4)).toEqual(["install", "node", "--dry-run", "--json"]);

      // Qualquer outra tecla cancela o plano.
      await h.press("x");
      expect(h.frame()).toContain("Cancelled.");
      expect(h.frame()).toContain("Details");

      // De novo o plano e, na mesma tecla, a execução: progresso vivo e resultado.
      await h.press("i");
      await settle(h);
      await h.press("i");
      const running = h.frame();
      expect(running).toMatch(/install node · running/);
      expect(running).toContain("Each step shows up here as the CLI writes the run log.");
      await settle(h, 80);
      const done = h.frame();
      expect(done).toContain("✓ install finished: node");
      expect(done).toMatch(/install node · done/);
      expect(done).not.toMatch(/\d+ marked/);
      expect(fake.calls[2]!.slice(-3)).toEqual(["install", "node", "--json"]);

      // Qualquer tecla fecha o progresso e volta aos detalhes.
      await h.press("k");
      expect(h.frame()).toContain("Details");

      // Remover um item instalado: mesmo plano e confirmação, com --yes.
      await h.press(" ");
      await h.press("r");
      await settle(h);
      expect(h.frame()).toContain("Plan · remove node");
      await h.press("r");
      await settle(h, 80);
      expect(h.frame()).toContain("sudo asks for a password");
      expect(h.frame()).toContain("remove node --yes");
      expect(fake.calls[3]!.slice(-5)).toEqual(["remove", "node", "--yes", "--dry-run", "--json"]);
      expect(fake.calls[4]!.slice(-4)).toEqual(["remove", "node", "--yes", "--json"]);

      // Código de saída diferente de 13: mensagem de falha aponta os logs.
      await h.press("r");
      await settle(h);
      await h.press("r");
      await settle(h, 80);
      expect(h.frame()).toContain("remove exited with 7. See the Logs tab.");
      expect(fake.calls).toHaveLength(7);
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 40_000);
});

describe("inventário: categoria concluída no idioma inglês", () => {
  let h: Harness;
  test("todos os itens instalados mostram a contagem completa e os textos em inglês", async () => {
    spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const languages = inventory.items.filter((i) => i.category === "languages");
    const selection: SelectedItem[] = languages.map((i) => ({ id: i.id, version: i.version, status: "ok" }));
    const rows = inventoryModel(inventory, DEBIAN.system!, DEBIAN.headless, selection).find((c) => c.id === "languages")!.rows;
    const done = rows.filter((r) => ["installed", "outdated", "failed"].includes(r.status)).length;
    const total = rows.filter((r) => !["unavailable", "system", "init"].includes(r.status)).length;

    h = await harness({
      language: "en",
      initialTab: "inventory",
      prepare: (dir) => state(dir, "selection.json", { schemaVersion: 1, items: selection }),
    });
    try {
      await h.press("l");
      const frame = h.frame();
      expect(frame).toContain("Languages");
      expect(frame).toContain("Node.js");
      expect(frame).toContain(`${done}/${total}`);
      expect(frame).toContain("● installed");
      expect(frame).toContain("Pinned");
      expect(frame).toContain("mise node");
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("usuário: checklist, PATH e sudo", () => {
  let h: Harness;
  test("o checklist lê PATH e sudo pelos probes, sem consultar o host", () => {
    spyOn(accessSystem, "privateAccess").mockReturnValue({ ok: true, missing: false, detail: "mock" });
    const home = mkdtempSync(join(tmpdir(), "sv-checklist-"));
    try {
      const localBin = join(home, ".local", "bin");
      mkdirSync(localBin, { recursive: true });
      const entries = (probes: Parameters<typeof userChecklist>[0]) => Object.fromEntries(userChecklist(probes).map((e) => [e.label, e]));
      const ok = entries({ groups: ["sudo"], sudoNoPassword: true, home, path: [localBin, join(home, "outro")].join(delimiter), initDone: true, agentAliases: false });
      expect(ok["sudo or wheel group"]!.ok).toBe(true);
      expect(ok["sudo without password"]!.ok).toBe(true);
      expect(ok["~/.local/bin in PATH"]!.ok).toBe(true);
      expect(ok["init completed"]!.ok).toBe(true);
      expect(ok["agent aliases off"]!.ok).toBe(true);

      const bad = entries({ groups: [], sudoNoPassword: false, home, path: join(home, "outro"), initDone: false, agentAliases: true });
      expect(bad["sudo or wheel group"]!.ok).toBe(false);
      expect(bad["sudo or wheel group"]!.detail).toBe("none");
      expect(bad["sudo without password"]!.ok).toBe(false);
      expect(bad["sudo without password"]!.detail).toBe("asks for a password");
      expect(bad["~/.local/bin in PATH"]!.ok).toBe(false);
      expect(bad["~/.local/bin in PATH"]!.detail).toBe("not in PATH");
      expect(bad["init completed"]!.ok).toBe(false);
      expect(bad["init completed"]!.detail).toBe("run setupvibe init");
      expect(bad["agent aliases skip permissions"]!.ok).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("a tela mostra tudo certo com o checklist completo e as pendências com sudo e grupos vazios", async () => {
    const groups = spyOn(model, "currentGroups").mockReturnValue(["sudo"]);
    const sudo = spyOn(model, "sudoWithoutPassword").mockReturnValue(true);
    spyOn(accessSystem, "privateAccess").mockReturnValue({ ok: true, missing: false, detail: "mock" });
    const home = spyOn(homeSystem, "homedir");
    h = await harness({
      language: "pt-BR",
      initialTab: "user",
      prepare: (dir) => {
        home.mockReturnValue(dir);
        mkdirSync(join(dir, ".local", "bin"), { recursive: true });
        process.env.PATH = [join(dir, ".local", "bin"), process.env.PATH].filter(Boolean).join(delimiter);
        state(dir, "config.json", {
          schemaVersion: 1,
          user: "ana",
          init: { done: true, at: "2026-01-01T00:00:00.000Z", version: "2.0.0", system: DEBIAN.system, prerequisites: inventory.items.filter((i) => i.initOnly).map((i) => i.id) },
          shell: { agentAliases: false },
        });
      },
    });
    try {
      const frame = h.frame();
      expect(frame).toContain("Usuário de trabalho");
      expect(frame).toContain("ana");
      expect(frame).toContain("init concluído");
      expect(frame).toContain("grupo sudo ou wheel");
      expect(frame).toContain("aliases dos agentes desligados");
      expect(frame).toContain("cco, cxo e oco não são criados");
      expect(frame).toContain("✓ Tudo certo com este usuário.");

      // Rótulos conhecidos são traduzidos; desconhecidos passam como estão.
      expect(checklistText("init completed")).toBe("init concluído");
      expect(checklistText("label fora do mapa")).toBe("label fora do mapa");

      // Sem grupo sudo e com senha pedida, a tela passa a listar as pendências.
      groups.mockReturnValue([]);
      sudo.mockReturnValue(false);
      await h.escape();
      await h.press("2");
      const pending = h.frame();
      expect(pending).toMatch(/Checklist · \d+ pendência\(s\)/);
      expect(pending).toContain("nenhum");
      expect(pending).toContain("pede senha");
    } finally {
      await h.stop();
    }
  }, 30_000);
});

describe("doctor: aplicação das correções", () => {
  let h: Harness;
  test("f aplica as correções, u limpa o aviso e uma falha mostra o código", async () => {
    const codes = [10, 5];
    let exec = 0;
    const fake = fakeCli(() => ({ code: codes[exec++]!, out: "{}" }));
    h = await harness({ language: "pt-BR", initialTab: "doctor" });
    try {
      expect(h.frame()).toContain("problema(s)");
      expect(h.frame()).toContain("em ordem");

      await h.press("f");
      await settle(h);
      expect(h.frame()).toContain("Correções seguras aplicadas.");
      expect(fake.calls[0]!.slice(-3)).toEqual(["doctor", "--fix", "--json"]);

      await h.press("u");
      expect(h.frame()).not.toContain("Correções seguras aplicadas.");

      await h.press("f");
      await settle(h);
      expect(h.frame()).toContain("doctor --fix saiu com 5.");

      await h.press("u");
      expect(h.frame()).not.toContain("saiu com 5");
    } finally {
      fake.restore();
      await h.stop();
    }
  }, 30_000);
});

describe("logs: vazio e com falha", () => {
  test("sem execuções explica o que vai aparecer; com falha mostra o evento e o erro", async () => {
    const empty = await harness({ language: "en", initialTab: "logs" });
    try {
      const frame = empty.frame();
      expect(frame).toContain("No runs yet.");
      expect(frame).toContain("Run setupvibe auto, or install");
      expect(frame).toMatch(/items on the Inventory tab\./);
      expect(frame).toContain("Every run that changes the machine");
      expect(frame).toContain("Events");
    } finally {
      await empty.stop();
    }

    const withRuns = await harness({
      language: "en",
      initialTab: "logs",
      prepare: (dir) => {
        mkdirSync(join(dir, "logs"), { recursive: true });
        writeFileSync(
          join(dir, "logs", "2026-11-12T10-00-00-000Z-install.log"),
          [
            { time: "2026-11-12T10:00:01.000Z", item: "node", action: "install", status: "ok" },
            { time: "2026-11-12T10:00:02.000Z", item: "go", action: "install", status: "fail", message: "checksum mismatch" },
          ].map((e) => JSON.stringify(e)).join("\n"),
        );
        writeFileSync(join(dir, "logs", "2026-11-13T09-00-00-000Z-auto.log"), JSON.stringify({ time: "2026-11-13T09:00:01.000Z", item: "php", action: "install", status: "skip" }));
      },
    });
    try {
      const newest = withRuns.frame();
      expect(newest).toContain("13/11 09:00  auto");
      expect(newest).toContain("12/11 10:00  install");
      expect(newest).toMatch(/auto · 1/);

      // j abre a execução mais antiga, com o evento que falhou e a mensagem.
      await withRuns.press("j");
      const failed = withRuns.frame();
      expect(failed).toMatch(/install · 2 · ✗ 1/);
      expect(failed).toContain("checksum mismatch");

      // k volta; j duas vezes para no último, sem estourar o índice.
      await withRuns.press("k");
      await withRuns.press("j");
      await withRuns.press("j");
      expect(withRuns.frame()).toMatch(/install · 2 · ✗ 1/);
    } finally {
      await withRuns.stop();
    }
  }, 30_000);
});

describe("portabilidade: simulação e ambiente restaurados", () => {
  test("o spy do sistema é local e o host volta a ser detectado depois do teste", () => {
    const sentinel: DetectedSystem = { ...DEBIAN, id: "simulado", system: undefined };
    const spy = spyOn(detection, "detectSystem").mockReturnValue(sentinel);
    expect(detection.detectSystem(inventory.systems).id).toBe("simulado");
    spy.mockRestore();
    expect(detection.detectSystem(inventory.systems).id).not.toBe("simulado");
  });

  test("o snapshot devolve HOME_VARIABLE, SETUPVIBE_LANG e PATH anteriores", () => {
    process.env[HOME_VARIABLE] = join(tmpdir(), "sv-outro");
    process.env.SETUPVIBE_LANG = "en";
    process.env.PATH = "/caminho/alterado";
    restoreEnv();
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) expect(key in process.env).toBe(false);
      else expect(process.env[key]).toBe(savedEnv[key]);
    }
  });
});

afterEach(() => {
  mock.restore();
  restoreEnv();
});

afterAll(() => {
  mock.restore();
  restoreEnv();
});
