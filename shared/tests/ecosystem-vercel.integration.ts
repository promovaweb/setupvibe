/** Teste de integração optativo. Executar com Bun e Node/npx em PATH. O npm usa cache e HOME temporários. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { type CatalogSkill, skillCatalog } from "../ecosystem/catalog.ts";
import { fetchVercel, operateSkills, vercelArgs, type SkillEnvironment, type SkillRequest } from "../ecosystem/skills.ts";

const scratch = mkdtempSync(join(tmpdir(), "sv-vercel-e2e-"));
try {
  const project = join(scratch, "projeto");
  const fixture = join(scratch, "fonte", "skills", "amostra");
  mkdirSync(project);
  mkdirSync(fixture, { recursive: true });
  const bin = dirname(Bun.spawnSync(["node", "-p", "process.execPath"]).stdout.toString().trim());
  const childEnv = {
    HOME: scratch, USERPROFILE: scratch, XDG_CONFIG_HOME: join(scratch, "config"),
    XDG_CACHE_HOME: join(scratch, "cache"), XDG_STATE_HOME: join(scratch, "state"), XDG_DATA_HOME: join(scratch, "data"),
    CODEX_HOME: join(scratch, "codex"), npm_config_cache: join(scratch, "npm"),
    PATH: [bin, process.env.PATH].join(delimiter),
  };
  const env: SkillEnvironment = {
    home: scratch, project, state: join(scratch, "estado"), edition: "remote", cliVersion: "1.8.1", launcher: ["npx"],
    system: { system: "debian", id: "debian", arch: "x64", version: "13", name: "Debian", wsl: false, headless: true, publicIp: false, variant: "remote-headless" },
    fetch: (s, payload) => {
      const args = vercelArgs(s, "1.8.1");
      if (s.id === "amostra") args[args.indexOf("add") + 1] = fixture;
      return fetchVercel(["npx", ...args], s, payload, childEnv);
    },
  };
  const req: SkillRequest = { action: "install", id: "amostra", scope: "project", agent: "codex", dryRun: false };
  const target = join(project, ".agents", "skills", "amostra");
  function revision(n: number): CatalogSkill {
    const text = `---\nname: amostra\ndescription: Validação do lote.\n---\nRevisão ${n}\n`;
    writeFileSync(join(fixture, "SKILL.md"), text);
    writeFileSync(join(fixture, "apoio.txt"), String(n));
    return { id: "amostra", group: "promovaweb", source: "promovaweb/teste", revision: String(n).repeat(40),
      manifestHash: createHash("sha256").update(text).digest("hex") };
  }
  for (const n of [1, 2]) {
    const s = revision(n);
    const result = await operateSkills({ ...req, action: n === 1 ? "install" : "update" }, env, [s]);
    assert.equal(result.code, 0, result.text);
    assert.deepEqual(readFileSync(join(target, "SKILL.md")), readFileSync(join(fixture, "SKILL.md")));
    assert.equal(readFileSync(join(target, "apoio.txt"), "utf8"), String(n));
  }
  const external = join(dirname(target), "pessoal");
  mkdirSync(external);
  const removed = await operateSkills({ ...req, action: "remove" }, env, [revision(2)]);
  assert.equal(removed.code, 0, removed.text);
  assert.equal(existsSync(target), false);
  assert.equal(existsSync(external), true);
  console.log("Vercel Skills 1.8.1 confirmou as duas revisões e a remoção seletiva no projeto temporário.");
  for (const group of ["recomendadas", "promovaweb"]) {
    if (!process.argv.includes("--public-pack") && !(group === "recomendadas" && process.argv.includes("--public-source"))) continue;
    const live = await operateSkills({ ...req, id: group }, env);
    assert.equal(live.code, 0, live.text);
    console.log(`Pack ${group} conferido: ${live.data.results.length} skills com revisão e SHA-256.`);
  }
} finally { rmSync(scratch, { recursive: true, force: true }); }
