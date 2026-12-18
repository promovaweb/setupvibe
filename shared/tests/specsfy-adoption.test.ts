/**
 * SetupVibe 2 is specified with Specsfy v2 (spec 0028): one spec package per
 * state folder, the project context in `.specsfy/` and `PROJECT.md`, the
 * `specsfy-*` skills linked for every agent, the Termfy spec format retired and
 * the TUI and web parity rule kept in the context files and skills.
 */
import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
/** Collapses line breaks and repeated spaces so wrapped Markdown still matches. */
const flat = (text: string) => text.replace(/\s+/g, " ");

/** The retired macro view file of the Termfy format, built so this file does not cite it. */
const RETIRED_MACRO = ["CLI", "SPEC"].join("");
const RETIRED_SKILLS = ["termfy-spec", "termfy-clispec"];
const STATES = ["draft", "defined", "planned", "in-progress", "review", "completed"];

/** Built artefacts that hold no searchable text: the ebooks of each release and the images. Reading them grows the test time with every release. */
const BINARY = /\.(pdf|epub|png|jpe?g|gif|webp|ico|woff2?|ttf|otf)$/i;

/** Text files Git tracks or would add (not ignored), that still exist in the worktree. */
function repositoryFiles(): string[] {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(out.split("\0").filter(Boolean))].filter((path) => {
    if (BINARY.test(path)) return false;
    const full = join(root, path);
    return existsSync(full) && !lstatSync(full).isSymbolicLink() && statSync(full).isFile();
  });
}

/** History records that may name the retired format: specs, v1 sources, changelogs and the spec index. */
function isHistory(path: string): boolean {
  return (
    path.startsWith("specs/") ||
    path.startsWith("legacy/") ||
    path === "CHANGELOG.md" ||
    path === "specs.md" ||
    path === ".specsfy/changelog.json"
  );
}

describe("Specsfy v2 layout and context", () => {
  // SPECSFY: SPEC-0028 AC-001 US-001 FR-001
  test("every spec lives in a state folder with spec.md, and spec.json from defined on, none loose in specs/", () => {
    const loose = readdirSync(join(root, "specs")).filter((name) => /^\d{4}-.*\.md$/.test(name));
    expect(loose).toEqual([]);
    let packages = 0;
    for (const state of STATES) {
      const dir = join(root, "specs", state);
      if (!existsSync(dir)) continue;
      for (const name of readdirSync(dir)) {
        if (!statSync(join(dir, name)).isDirectory()) continue;
        expect(name, `${state}/${name}`).toMatch(/^\d{4}-[a-z0-9-]+$/);
        expect(existsSync(join(dir, name, "spec.md")), `${state}/${name}/spec.md`).toBe(true);
        // The binary writes spec.json on the first transition, so a draft may not have it yet.
        if (state !== "draft") expect(existsSync(join(dir, name, "spec.json")), `${state}/${name}/spec.json`).toBe(true);
        packages++;
      }
    }
    expect(packages).toBeGreaterThanOrEqual(28);
  });

  // SPECSFY: SPEC-0028 AC-002 US-001 FR-001 NFR-001
  test("the project context is in place and AGENTS.md stays below the agy limit with the Specsfy block", () => {
    for (const path of [".specsfy/Spec.md", ".specsfy/STACK.md", ".specsfy/RULES.md", ".specsfy/DATABASE.md", "PROJECT.md"]) {
      expect(existsSync(join(root, path)), path).toBe(true);
    }
    expect(read(".specsfy/STACK.md")).toContain("Bun");
    const agents = readFileSync(join(root, "AGENTS.md"));
    expect(agents.byteLength).toBeLessThan(24_000);
    const text = agents.toString("utf8");
    expect(text).toContain("<!-- specsfy:framework:start -->");
    expect(text).toContain("@.specsfy/Spec.md");
    expect(text).toContain("<!-- specsfy:framework:end -->");
    expect(lstatSync(join(root, "CLAUDE.md")).isSymbolicLink()).toBe(true);
    expect(readlinkSync(join(root, "CLAUDE.md"))).toBe("AGENTS.md");
  });

  // SPECSFY: SPEC-0028 AC-003 US-001 FR-001 NFR-001
  test("the specsfy skills are linked for Claude Code and the specsfy MCP is set for every agent", () => {
    const skills = readdirSync(join(root, ".agents/skills")).filter((name) => name.startsWith("specsfy-"));
    expect(skills.length).toBeGreaterThanOrEqual(14);
    for (const name of skills) {
      const link = join(root, ".claude/skills", name);
      expect(existsSync(link), `.claude/skills/${name}`).toBe(true);
      expect(lstatSync(link).isSymbolicLink(), `.claude/skills/${name} is a link`).toBe(true);
      expect(readlinkSync(link)).toBe(`../../.agents/skills/${name}`);
      expect(realpathSync(link)).toBe(realpathSync(join(root, ".agents/skills", name)));
    }
    expect(JSON.parse(read(".mcp.json")).mcpServers.specsfy.args).toEqual(["mcp"]);
    expect(JSON.parse(read("opencode.json")).mcp.specsfy.command).toEqual(["specsfy", "mcp"]);
    expect(JSON.parse(read(".agents/plugins/specsfy/mcp_config.json")).mcpServers.specsfy.args).toEqual(["mcp"]);
    expect(read(".codex/config.toml")).toContain("[mcp_servers.specsfy]");
  });
});

describe("Termfy spec format retired", () => {
  // SPECSFY: SPEC-0028 AC-004 US-002 FR-002 NFR-002
  test("the macro view file is gone and its content lives in PROJECT.md and legacy/ARCHITECTURE.md", () => {
    expect(existsSync(join(root, `${RETIRED_MACRO}.md`))).toBe(false);
    const project = read("PROJECT.md");
    for (const heading of ["## Finalidade", "## Pessoas e contexto de uso", "## Capacidades principais", "## Limites", "## Integrações", "## Superfície", "## Pendências herdadas"]) {
      expect(project, heading).toContain(heading);
    }
    for (const word of ["APT", "Homebrew", "mise", "SHA256SUMS", "Sigstore", "Tailscale"]) expect(project, word).toContain(word);
    expect(existsSync(join(root, "legacy/ARCHITECTURE.md"))).toBe(true);
  });

  // SPECSFY: SPEC-0028 AC-005 US-002 FR-002 NFR-002
  test("the termfy-spec and termfy-clispec skills are gone and nothing points at them", () => {
    for (const name of RETIRED_SKILLS) {
      expect(existsSync(join(root, ".agents/skills", name)), `.agents/skills/${name}`).toBe(false);
      let linked = true;
      try {
        lstatSync(join(root, ".claude/skills", name));
      } catch {
        linked = false;
      }
      expect(linked, `.claude/skills/${name}`).toBe(false);
      expect(existsSync(join(root, ".codex/skills", name)), `.codex/skills/${name}`).toBe(false);
    }
    const offenders = repositoryFiles()
      .filter((path) => !isHistory(path) && path !== "shared/tests/specsfy-adoption.test.ts")
      .filter((path) => RETIRED_SKILLS.some((name) => readFileSync(join(root, path), "utf8").includes(name)));
    expect(offenders).toEqual([]);
    expect(read("skills-lock.json")).not.toContain("termfy-");
  });

  // SPECSFY: SPEC-0028 AC-006 US-002 FR-002 NFR-002
  test("no repository file outside the history records cites the retired macro view", () => {
    const offenders = repositoryFiles()
      .filter((path) => !isHistory(path))
      .filter((path) => readFileSync(join(root, path), "utf8").includes(RETIRED_MACRO));
    expect(offenders).toEqual([]);
  });
});

describe("TUI and web parity rule", () => {
  // SPECSFY: SPEC-0028 AC-007 US-003 FR-003 NFR-001
  test("AGENTS.md, V2.md and PROJECT.md keep the parity rule", () => {
    const agents = readFileSync(join(root, "AGENTS.md"));
    const rule = "everything the TUI of an edition shows or does exists in the web interface of that edition";
    expect(flat(agents.toString("utf8"))).toContain(rule);
    expect(flat(agents.subarray(0, 24_000).toString("utf8"))).toContain(rule);
    expect(flat(read("V2.md"))).toContain("Every spec that touches the TUI carries the web module, and the other way around");
    expect(flat(read("PROJECT.md"))).toContain("Tudo o que a TUI de uma edição mostra ou faz existe na interface web dessa edição, e o inverso");
  });

  // SPECSFY: SPEC-0028 AC-008 US-003 FR-003
  test("CONTRIBUTING.md keeps the parity rule in both languages", () => {
    const text = flat(read("CONTRIBUTING.md"));
    expect(text).toContain("O que muda na TUI muda na web na mesma spec, e o inverso");
    expect(text).toContain("What changes in the TUI changes in the web in the same spec, and the other way around");
  });

  // SPECSFY: SPEC-0028 AC-009 US-003 FR-003
  test("the setupvibe-v2-dev and setupvibe-docs skills keep the parity rule", () => {
    expect(flat(read(".agents/skills/setupvibe-v2-dev/SKILL.md"))).toContain(
      "A change to a TUI screen, action or datum carries the web module in the same spec, and a web change carries the TUI",
    );
    expect(flat(read(".agents/skills/setupvibe-docs/SKILL.md"))).toContain(
      "Tudo o que a TUI de uma edição mostra ou faz existe na interface web dessa edição, e o inverso",
    );
  });
});

/** Recursively collects regular files under a directory, returning paths relative to the repository root. */
function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (entry.isFile()) acc.push(full.slice(root.length + 1));
  }
  return acc;
}

describe("Specsfy v2 full adoption (SPEC-0082)", () => {
  // SPECSFY: SPEC-0082 AC-007 US-001 FR-001 FR-006
  test("CHANGELOG.md has Specsfy markers, no separator bullet items and standard release headings", () => {
    const changelog = read("CHANGELOG.md");
    const startIdx = changelog.indexOf("<!-- specsfy:changelog:start -->");
    const endIdx = changelog.indexOf("<!-- specsfy:changelog:end -->");
    expect(startIdx).toBeGreaterThanOrEqual(0);
    expect(endIdx).toBeGreaterThan(startIdx);
    expect(changelog).not.toMatch(/^\s*-\s+---\s*$/m);
    const devHeadings = changelog.match(/^## \[2\.0\.0-dev\.\d+\] - \d{4}-\d{2}-\d{2}$/gm) ?? [];
    expect(devHeadings.length).toBeGreaterThan(0);
    expect(changelog).toMatch(/^## \[2\.0\.0-dev\.95\] - \d{4}-\d{2}-\d{2}$/m);
  });

  // SPECSFY: SPEC-0082 AC-007 US-001 FR-001 FR-006
  test("v2.yml release awk extracts 2.0.0-dev.95 notes and stops before 2.0.0-dev.94", () => {
    const workflow = read(".github/workflows/v2.yml");
    const awkLine = workflow
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.startsWith("awk ") && line.includes("CHANGELOG.md"));
    expect(awkLine).toBeDefined();

    // Extract the awk command before redirection (`> notes.md`) and run it with GITHUB_REF_NAME=v2.0.0-dev.95.
    const cmd = awkLine!.replace(/\s*>\s*\S+\s*$/, "");
    const proc = Bun.spawnSync(["bash", "-c", cmd], {
      cwd: root,
      env: { ...process.env, GITHUB_REF_NAME: "v2.0.0-dev.95" },
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(proc.exitCode).toBe(0);
    const notes = new TextDecoder().decode(proc.stdout);
    expect(notes).toContain("Laravel CLI 0.5.5");
    expect(notes).toContain("Omarchy (spec 0080");
    expect(notes).not.toContain("2.0.0-dev.94");
    expect(notes).not.toContain("Bluefin, Aurora e Bazzite");
  });

  // SPECSFY: SPEC-0082 AC-006 US-001 FR-001 NFR-001
  test("web/src keeps Storybook and mockup out of the bundle and build-web starts from web/src/main.tsx", () => {
    const forbidden = /(?:from\s+["'][^"']*(?:\.stories|mockup\/|resources\/js\/|\.storybook\/)|import\s*\(\s*["'][^"']*(?:\.stories|mockup\/|resources\/js\/|\.storybook\/))/;
    const offenders = walkFiles(join(root, "web/src"))
      .filter((path) => /\.(tsx?|jsx?|mjs|cjs)$/.test(path) && !path.endsWith(".stories.tsx"))
      .filter((path) => forbidden.test(read(path)));
    expect(offenders).toEqual([]);

    const buildWeb = read("scripts/build-web.ts");
    expect(buildWeb).toContain('join(WEB, "index.html")');
    expect(read("web/index.html")).toContain('src="./src/main.tsx"');
    expect(buildWeb).not.toContain(".storybook");
    expect(buildWeb).not.toContain("mockup/");
    expect(buildWeb).not.toContain("resources/js/");
  });

  // SPECSFY: SPEC-0082 AC-001 US-001 FR-001 FR-006 NFR-001
  test(".specsfy/agents.json assigns code, interface, documentation and tests to antigravity-cli", () => {
    const agents = JSON.parse(read(".specsfy/agents.json")) as {
      roles: Record<string, { agent: string; model?: string; effort?: string }>;
    };
    for (const role of ["code", "interface", "documentation", "tests"]) {
      expect(agents.roles[role]?.agent, `roles.${role}.agent`).toBe("antigravity-cli");
    }
  });
});
