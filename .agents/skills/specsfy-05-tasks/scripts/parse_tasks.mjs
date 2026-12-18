/**
 * Marcadores de tarefa da v2 (spec 0027): `[ ]` aberta, `[~]` em
 * desenvolvimento, `[x]` fechada e `[!]` com erro. Só `[x]` conta como
 * concluída; os itens de checklist seguem só com `[ ]` e `[x]`.
 */
const STATUS_BY_MARK = { " ": "open", "~": "in_progress", x: "done", X: "done", "!": "error" };

/** Converte o marcador da linha no status da tarefa. */
export function statusOfMark(mark) {
  return STATUS_BY_MARK[mark] ?? "open";
}

/** Título da seção das tarefas de revisão (spec 0039), com ou sem o número. */
export const REVIEW_SECTION = /^(#{1,6})[ \t]+(?:\d+\.[ \t]+)?Coment[aá]rios e revis[aã]o[ \t]*$/u;

/**
 * Título da seção `Rodada de bugs` (spec 0062 do binário), escrita só por
 * `specsfy bugs assign|unassign`. Suas linhas são tarefas `R` com a mesma
 * numeração de `Comentários e revisão`.
 */
export const BUG_ROUND_SECTION = /^(#{1,6})[ \t]+(?:\d+\.[ \t]+)?Rodada de bugs[ \t]*$/u;

/** Casa o título de uma das duas seções de tarefas `R`. */
export function reviewSectionOpening(line) {
  return REVIEW_SECTION.exec(line) ?? BUG_ROUND_SECTION.exec(line);
}

/**
 * Lê as tarefas de revisão `R<n>` das seções `Comentários e revisão` e
 * `Rodada de bugs`, fora de blocos cercados. Cada uma traz o status, a
 * origem (comentário, sugestão ou bug) e o motivo do descarte quando a linha
 * termina em `(descartado: motivo)`. Spec sem as seções devolve lista vazia.
 */
export function parseReviewTasks(text) {
  const reviews = [];
  let inReview = false, level = 0, fence = null;
  for (const [index, line] of text.split(/\r?\n/u).entries()) {
    const delimiter = /^\s{0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (delimiter) {
      if (!fence) fence = delimiter;
      else if (delimiter[0] === fence[0] && delimiter.length >= fence.length && line.trim() === delimiter) fence = null;
      continue;
    }
    if (fence) continue;
    const heading = /^(#{1,6})[ \t]/u.exec(line);
    if (heading) {
      const opening = reviewSectionOpening(line.trimEnd());
      if (opening) { inReview = true; level = opening[1].length; }
      else if (inReview && heading[1].length <= level) inReview = false;
      continue;
    }
    if (!inReview) continue;
    const task = /^\s?[-*+]\s*\[([ xX~!])\]\s+(?:\*\*|`)?R(\d+)\b(.*?)\s*$/u.exec(line);
    if (!task) continue;
    const bug = /\[bug (BUG-\d{4,})\]/u.exec(task[3]);
    const ref = bug ? [null, "bug", bug[1]] : /\[(comentário|comentario|sugestão|sugestao) ([cf]-[\w-]+)\]/u.exec(task[3]);
    const status = statusOfMark(task[1]);
    reviews.push({
      id: `R${task[2]}`,
      complete: status === "done",
      status,
      text: task[3].trim(),
      line: index + 1,
      ref: ref ? { type: ref[1] === "bug" ? "bug" : ref[1].startsWith("c") ? "comment" : "suggestion", id: ref[2] } : null,
      dismissed: /\(descartado: (.*)\)\s*$/u.exec(task[3])?.[1] ?? null,
    });
  }
  return reviews;
}

/** Soma as tarefas por status: `open`, `in_progress`, `done` e `error`. */
export function countStatuses(items) {
  const totals = { open: 0, in_progress: 0, done: 0, error: 0 };
  for (const item of items) totals[item.status] += 1;
  return totals;
}

/** Diz se alguma linha de tarefa usa os marcadores da v2 (`[~]` ou `[!]`). */
export function usesV2Markers(items) {
  return items.some((item) => item.status === "in_progress" || item.status === "error");
}

/** Projeta tarefas e checklists, separando anotações sem alterar a spec. */
export function parseTasks(text) {
  const tasks = [], orphans = [], others = [];
  let active = null, fence = null, inReview = false, reviewLevel = 0;
  const hasSection = /^#{1,6}\s+14\.\s+Tarefas\s*$/mu.test(text);
  let inTasks = !hasSection;
  for (const [index, line] of text.split(/\r?\n/u).entries()) {
    const delimiter = /^\s{0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
    if (delimiter) {
      if (!fence) fence = delimiter;
      else if (delimiter[0] === fence[0] && delimiter.length >= fence.length && line.trim() === delimiter) fence = null;
      continue;
    }
    if (fence) continue;
    if (/^#{1,6}\s/u.test(line)) {
      active = null;
      const opening = reviewSectionOpening(line.trimEnd());
      if (opening) { inReview = true; reviewLevel = opening[1].length; }
      else if (inReview && line.match(/^#+/u)[0].length <= reviewLevel) inReview = false;
      if (hasSection && /^#{1,6}\s+\d+\./u.test(line)) inTasks = /^#{1,6}\s+14\.\s+Tarefas\s*$/u.test(line);
    }
    const task = inTasks && /^\s*- \[([ xX~!])\] (T\d{3,})\s+(.+?)[—-] Refs:\s*(.+?)\s+[—-] Depends:\s*(.+?)\s*$/u.exec(line);
    const indent = line.length - line.trimStart().length;
    if (task) {
      active = { complete: task[1].toLowerCase() === 'x', status: statusOfMark(task[1]), id: task[2], depends: task[5].toLowerCase() === 'none' ? [] : [...task[5].matchAll(/\bT\d{3,}\b/g)].map(item => item[0]), checklist: [], indent };
      tasks.push(active);
      continue;
    }
    const item = /^\s*[-*+]\s*\[([ xX~!])\]\s+(.+?)\s*$/u.exec(line);
    if (!item) continue;
    if (inReview && /^(?:\*\*|`)?R\d+\b/u.test(item[2])) continue;
    const cycle = /^\*\*(PREP|EXECUTE|VERIFY|VISUAL|EVIDENCE|IMPROVE)\*\*:\s*(.*)$/u.exec(item[2]);
    const complete = item[1].toLowerCase() === 'x';
    if (cycle && inTasks && active && indent > active.indent) active.checklist.push({ name: cycle[1], description: cycle[2], complete });
    else { others.push({ complete, line: index + 1 }); if (cycle) orphans.push(index + 1); }
    if (active && indent <= active.indent) active = null;
  }
  return { tasks, orphans, others };
}

/** Lê tarefas e checklists da seção 14 para os gates de spec e de tarefas. */
function taskSection(text) {
  const lines = Array.from(specLines(text), ({ line }) => line);
  const start = lines.findIndex((line) => /^#{1,6}\s+(?:14\.\s+)?Tarefas\s*$/i.test(line));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  const closingHeading = new RegExp(`^#{1,${level}}\\s`);
  const end = lines.findIndex((line, index) => index > start && closingHeading.test(line));
  return { lines: lines.slice(start + 1, end < 0 ? undefined : end), start };
}

function* specLines(text) {
  let fence;
  let index = 0;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/u, "");
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line);
    if (delimiter) {
      const [, marker, remainder] = delimiter;
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length && !remainder.trim()) fence = undefined;
    }
    yield { line: fence || delimiter ? "" : line, index };
    index += raw.length + 1;
  }
}

/** Lê declarações Markdown, sem contar menções em referências ou exemplos cercados. */
export function parseSpecIds(text, tasks = parseGateTasks(text)) {
  const declarations = new Map();
  const heading = /^ {0,3}####[ \t]+((?:US|AC)-\d{3,})\b/u;
  const requirement = /^ {0,3}(?:[-*+][ \t]+)?(?:((?:N?FR|DEC)-\d{3,})[ \t]*[:—–-]|\*\*((?:N?FR|DEC)-\d{3,})(?:\*\*[ \t]*[:—–-]|[ \t]*[:—–-]\*\*))/u;
  for (const { line, index } of specLines(text)) {
    const row = requirement.exec(line);
    const id = heading.exec(line)?.[1] ?? row?.[1] ?? row?.[2];
    if (id && !declarations.has(id)) declarations.set(id, { index });
  }
  for (const task of tasks) declarations.set(task.id, { line: task.line });
  return declarations;
}

export function specReferences(text) {
  return new Set(text.match(/\b(?:(?:US|N?FR|AC)-\d{3,}|T\d{3,})\b/gu));
}

export function parseGateTasks(text, errors = []) {
  const section = taskSection(text);
  if (!section) {
    errors.push("Seção rígida 14. Tarefas ausente.");
    return [];
  }

  const tasks = [];
  let active;
  let subsection = "";
  for (const [offset, raw] of section.lines.entries()) {
    const line = section.start + offset + 2;
    const heading = /^ {0,3}#{1,6}[ \t]+(.+?)\s*$/u.exec(raw);
    if (heading) subsection = heading[1];
    const task = raw.match(/^\s*-\s+\[([ xX~!])\]\s+(T\d{3,})\s+(.+)$/);
    if (task) {
      const [, checked, id, content] = task;
      const contract = content.match(/\s+[—-]\s+Refs:\s*(.*?)\s+[—-]\s+Depends:\s*(.+?)\s*$/);
      if (!contract) errors.push(`Linha ${line} (${id}) não segue '— Refs: ... — Depends: ...'.`);
      const prefix = content.match(/^(?:\[[A-Z]+(?:-\d{3,})?\][ \t]+)+/)?.[0] ?? "";
      active = {
        id,
        complete: checked.toLowerCase() === "x",
        status: statusOfMark(checked),
        raw,
        description: content.slice(prefix.length, contract?.index),
        tags: new Set([...prefix.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1])),
        refs: new Set(contract?.[1].match(/\b(?:US|AC|FR|NFR)-\d{3,}\b/g)),
        depends: new Set(contract?.[2].match(/\bT\d{3,}\b/g)),
        line,
        checklist: [],
        subsection,
        annotations: [],
      };
      tasks.push(active);
      continue;
    }

    if (active && !heading && raw.length - raw.trimStart().length > active.raw.length - active.raw.trimStart().length) {
      const annotation = /^\s*-\s+Especialista:\s+(.+?)\s*$/iu.exec(raw);
      if (annotation) active.annotations.push(annotation[1]);
    } else if (heading || raw.trim()) {
      active = undefined;
    }
    const checklist = raw.match(/^\s{2,}-\s+\[([ xX])\]\s+\*\*(PREP|EXECUTE|VERIFY|VISUAL|EVIDENCE|IMPROVE)\*\*:\s+(.+?)\s*$/);
    if (checklist && active) {
      active.checklist.push({ key: checklist[2], complete: checklist[1].toLowerCase() === "x", text: checklist[3], line });
    } else if (/^\s{2,}-\s+\[[ xX]\]\s+/.test(raw) && active) {
      errors.push(`Linha ${line} (${active.id}) possui item de checklist fora do formato canônico.`);
    }
  }
  return tasks;
}
