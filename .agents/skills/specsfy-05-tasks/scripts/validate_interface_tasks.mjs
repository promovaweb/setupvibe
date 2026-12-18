#!/usr/bin/env node
/** Valida a fase de interface exigida para specs com tela usada por pessoas. */
import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { parseGateTasks } from "./parse_tasks.mjs";

const components = "specsfy-specialist-ui-components (components)";

/**
 * A tarefa cria ou altera componente: cita arquivo `.tsx`/`.jsx` ou, na fase
 * de interface de uma stack React, fala de tela, página, componente,
 * formulário, navegação, menu ou layout na linha ou no passo EXECUTE. Tarefa de dados da fase de interface
 * (`mockup/data/*.ts`, fábricas do Faker) não cria componente e não exige a
 * anotação de `ui-components`.
 */
function materializesReact(task, reactStack, inInterfacePhase) {
  if (!task.tags.has("CODE") || task.tags.has("TEST") || task.tags.has("MIGRATION")) return false;
  const execute = task.checklist.find(({ key }) => key === "EXECUTE")?.text ?? "";
  const work = `${task.description} ${execute}`;
  if (/\.(?:jsx|tsx)\b|\b(?:telas?|páginas?|componentes?|formulários?) React\b/iu.test(work)) return true;
  return reactStack && (inInterfacePhase || /^Fase de interface$/iu.test(task.subsection)) &&
    /(?<![\p{L}])(?:telas?|páginas?|componentes?|formulários?|navegação|menus?|layouts?)(?![\p{L}])/iu.test(work);
}

const args = process.argv.slice(2);
const projectFlag = args.indexOf("--project");
const project = projectFlag < 0 ? undefined : args[projectFlag + 1];
const input = args.find((argument, index) => !argument.startsWith("--") && (projectFlag < 0 || index !== projectFlag + 1));

function projectRoot(path) {
  if (project) return resolve(project);
  for (let directory = dirname(path); ; directory = dirname(directory)) {
    if (statSync(resolve(directory, ".specsfy"), { throwIfNoEntry: false })?.isDirectory()) return directory;
    if (statSync(resolve(directory, ".agents"), { throwIfNoEntry: false })?.isDirectory()) return directory;
    if (basename(directory) === "specs" && basename(dirname(directory)) !== "specs") return dirname(directory);
    if (dirname(directory) === directory) return dirname(path);
  }
}

if (!input || !existsSync(input)) {
  console.error(`ERRO: Arquivo não encontrado: ${input ?? ""}`);
  process.exitCode = 1;
} else {
  const path = resolve(input);
  const root = projectRoot(path);
  const text = await readFile(path, "utf8");
  const hasInterface = /^\|\s*Interface para pessoas\s*\|\s*Sim\b/im.test(text);
  const errors = [];
  const warnings = [];

  if (hasInterface) {
    const taskStart = text.search(/^###\s+14\.\s+Tarefas[ \t]*$/im);
    const taskTail = taskStart < 0 ? "" : text.slice(taskStart);
    const taskEnd = taskTail.search(/^###\s+15\.\s+/im);
    const tasks = taskTail.slice(0, taskEnd < 0 ? undefined : taskEnd);
    const screens = text.match(/^####\s+Telas e responsabilidades[ \t]*$([\s\S]*?)(?=^####\s|^###\s|(?![\s\S]))/im)?.[1] ?? "";
    const blocks = text.match(/^####\s+Blocos React e componentes selecionados[ \t]*$([\s\S]*?)(?=^####\s|^###\s|(?![\s\S]))/im)?.[1] ?? "";
    const screenCount = [...screens.matchAll(/^\s*-\s+.+$/gm)].length;
    const phase = tasks.match(/^####\s+Fase de interface[ \t]*$([\s\S]*?)(?=^####\s|^###\s|(?![\s\S]))/im)?.[1];
    const phaseTaskMatches = phase ? [...phase.matchAll(/^\s*-\s+\[[ xX~!]\]\s+(T\d{3,})\b/gm)] : [];
    const phaseTaskIds = new Set(phaseTaskMatches.map((match) => match[1]));
    const taskCount = phaseTaskMatches.length;

    if (!phase) errors.push("Interface para pessoas exige a subseção 'Fase de interface' na seção 14.");
    if (!taskCount) errors.push("Fase de interface exige ao menos uma tarefa de tela, formulário ou interação.");
    if (!blocks.trim()) errors.push("Interface para pessoas exige a lista de blocos React e componentes selecionados na seção 10.");
    if (phase && !phase.includes("INTERFACE.md")) errors.push("Fase de interface deve atualizar INTERFACE.md com os blocos e componentes usados.");
    if (screenCount && taskCount < screenCount) {
      errors.push(`Fase de interface possui ${taskCount} tarefa(s) para ${screenCount} tela(s) registrada(s).`);
    }
    const source = tasks.replace(/<!--[\s\S]*?-->/gu, (comment) => comment.replace(/[^\r\n]/gu, " "));
    const stack = text.match(/^####\s+Stack e convenções de interface[ \t]*$([\s\S]*?)(?=^#{1,6}\s|(?![\s\S]))/im)?.[1] ?? "";
    const reactStack = /\bReact\b/iu.test(stack);
    const missingSkills = new Set();
    for (const task of parseGateTasks(source)) {
      // Older specs prefixed the name with the Codex mention sign or wrapped it in backticks.
      const annotations = task.annotations.map((annotation) => annotation.replace(/^[`$]+|`/gu, ""));
      if (materializesReact(task, reactStack, phaseTaskIds.has(task.id)) && !annotations.includes(components)) {
        errors.push(`${task.id} exige 'Especialista: ${components}' no próprio bloco da tarefa.`);
      }
      for (const annotation of annotations) {
        const skillName = annotation.match(/^([a-z0-9][a-z0-9-]*)/i)?.[1];
        if (!skillName || missingSkills.has(skillName)) continue;
        if (!statSync(resolve(root, ".agents", "skills", skillName), { throwIfNoEntry: false })?.isDirectory()) {
          missingSkills.add(skillName);
          warnings.push(
            `${skillName} declarado e não instalado em .agents/skills/${skillName}. Instale com: npx skills add https://github.com/promovaweb/specsfy --skill ${skillName} --agent claude-code --agent codex --agent antigravity-cli --agent opencode --copy --full-depth`,
          );
        }
      }
    }
  }

  warnings.forEach((warning) => console.log(`AVISO: ${warning}`));
  errors.forEach((error) => console.error(`ERRO: ${error}`));
  if (!errors.length) console.log("Interface nas tarefas: OK");
  process.exitCode = errors.length ? 1 : 0;
}
