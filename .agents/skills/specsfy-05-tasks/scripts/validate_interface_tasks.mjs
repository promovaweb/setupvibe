#!/usr/bin/env node
/** Valida a fase de interface exigida para specs com tela usada por pessoas. */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { parseGateTasks } from "./parse_tasks.mjs";

const components = "specsfy-specialist-ui-components (components)";

/**
 * A tarefa cria ou altera componente: cita arquivo `.tsx`/`.jsx` ou, na fase
 * de interface de uma stack React, fala de tela, página, componente,
 * formulário, navegação, menu ou layout na linha ou no passo EXECUTE. Tarefa de dados da fase de interface
 * (`mockup/data/*.ts`, fábricas do Faker) não cria componente e não exige a
 * anotação de `ui-components`.
 */
function materializesReact(task, reactStack) {
  if (!task.tags.has("CODE") || task.tags.has("TEST") || task.tags.has("MIGRATION")) return false;
  const execute = task.checklist.find(({ key }) => key === "EXECUTE")?.text ?? "";
  const work = `${task.description} ${execute}`;
  if (/\.(?:jsx|tsx)\b|\b(?:telas?|páginas?|componentes?|formulários?) React\b/iu.test(work)) return true;
  return reactStack && /^Fase de interface$/iu.test(task.subsection) &&
    /(?<![\p{L}])(?:telas?|páginas?|componentes?|formulários?|navegação|menus?|layouts?)(?![\p{L}])/iu.test(work);
}

const input = process.argv.slice(2).find((argument) => !argument.startsWith("--"));

if (!input || !existsSync(input)) {
  console.error(`ERRO: Arquivo não encontrado: ${input ?? ""}`);
  process.exitCode = 1;
} else {
  const text = await readFile(input, "utf8");
  const hasInterface = /^\|\s*Interface para pessoas\s*\|\s*Sim\b/im.test(text);
  const errors = [];

  if (hasInterface) {
    const taskStart = text.search(/^###\s+14\.\s+Tarefas[ \t]*$/im);
    const taskTail = taskStart < 0 ? "" : text.slice(taskStart);
    const taskEnd = taskTail.search(/^###\s+15\.\s+/im);
    const tasks = taskTail.slice(0, taskEnd < 0 ? undefined : taskEnd);
    const screens = text.match(/^####\s+Telas e responsabilidades[ \t]*$([\s\S]*?)(?=^####|^###)/im)?.[1] ?? "";
    const blocks = text.match(/^####\s+Blocos React e componentes selecionados[ \t]*$([\s\S]*?)(?=^####|^###)/im)?.[1] ?? "";
    const screenCount = [...screens.matchAll(/^\s*-\s+.+$/gm)].length;
    const phase = tasks.match(/^####\s+Fase de interface[ \t]*$([\s\S]*?)(?=^####|^###|(?![\s\S]))/im)?.[1];
    const taskCount = phase ? [...phase.matchAll(/^\s*-\s+\[[ xX~!]\]\s+T\d{3,}\b/gm)].length : 0;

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
    for (const task of parseGateTasks(source)) {
      // Older specs prefixed the name with the Codex mention sign or wrapped it in backticks.
      const annotations = task.annotations.map((annotation) => annotation.replace(/^[`$]+|`/gu, ""));
      if (materializesReact(task, reactStack) && !annotations.includes(components)) {
        errors.push(`${task.id} exige 'Especialista: ${components}' no próprio bloco da tarefa.`);
      }
    }
  }

  errors.forEach((error) => console.error(`ERRO: ${error}`));
  if (!errors.length) console.log("Interface nas tarefas: OK");
  process.exitCode = errors.length ? 1 : 0;
}
