#!/usr/bin/env node
/**
 * Importa somente requisitos de desenvolvimento do MVP como backlog e spec
 * Draft. A milestone registra a proveniência e a triagem sem copiar contexto
 * de negócio. Lacunas permanecem pendentes; o fluxo não implementa código nem
 * passa gates.
 *
 * Dois formatos:
 *
 * - estruturado, o da skill `specsfy-00-mvp` (`## Funcionalidades` com
 *   `MVP-NNN`, `## Mapa de telas`, `## Mapa de entidades`): cada item de
 *   `Funcionalidades` é um tema; `existente` não gera backlog nem spec,
 *   `[negócio]` fica só no MVP.md, e no fluxo `mockup-first` a spec nasce
 *   com as fases separadas e `mvp`, `screens`, `entities` e `phases` no
 *   `spec.json`. É o mesmo resultado de `specsfy milestones import-mvp`;
 * - livre: cada seção `##` (ou parágrafo) é um tema, classificado como de
 *   desenvolvimento ou de negócio.
 */

import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const skillRoot = dirname(fileURLToPath(import.meta.url));
const backlogScript = resolve(skillRoot, "../../specsfy-02-backlog/scripts/iniciar_backlog.mjs");
const specScript = resolve(skillRoot, "../../specsfy-03-specify/scripts/iniciar_spec.mjs");

function fail(message) { throw new Error(message); }

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith("--")) fail(`argumento inválido: ${key}`);
    if (value === undefined || value.startsWith("--")) fail(`valor ausente para ${key}`);
    values[key.slice(2)] = value;
    index += 1;
  }
  return values;
}

function containsSensitiveData(content) {
  return /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*\S+/iu.test(content);
}

function titleFromTheme(theme, index) {
  const firstLine = theme.split(/\r?\n/u).find((line) => line.trim())?.replace(/^#+\s*/u, "").trim();
  return firstLine && firstLine.length <= 100 ? firstLine : `Tema ${index} do MVP`;
}

const developmentSignals = [
  "cadastro", "consulta", "listagem", "dashboard", "tela", "pagina", "formulario",
  "login", "autenticacao", "autorizacao", "integracao", "api", "endpoint", "banco",
  "persist", "notificacao", "upload", "download", "workflow", "funcionalidade",
  "feature", "servico", "relatorio", "filtro", "busca", "criar", "editar", "excluir",
  "listar", "consultar", "enviar", "gerar", "salvar", "automatizar", "receber",
  "mostrar", "acompanhar", "visualizar", "pedido", "cliente", "andamento",
];

const nonDevelopmentHeadings = [
  "visao", "visao do produto", "publico", "publico-alvo", "persona", "posicionamento",
  "principios", "principios do produto", "contexto", "problema", "metricas", "metricas de sucesso",
  "premissas", "restricoes", "escopo", "fora de escopo", "objetivo geral", "modelo de negocio",
  "modelo comercial", "monetizacao", "preco", "precificacao", "receita", "jornada do cliente",
];

function classifyTheme(theme, index) {
  const title = normalized(titleFromTheme(theme, index));
  const text = normalized(theme);
  const explicitBuild = /\b(?:desenvolver|desenvolvimento|implementar|implementacao|construir|criar|entregar|feature|funcionalidade)\b/u.test(text);
  const explicitBehavior = /\b(?:sistema|aplicacao|app|produto|servico)\b.{0,80}\b(?:deve|permitir|possibilitar|salvar|consultar|listar|enviar|gerar|automatizar)\b/u.test(text);
  const headingOnlyContext = nonDevelopmentHeadings.some((value) => title === value || title.startsWith(`${value}:`));
  const featureNoun = developmentSignals.some((value) => title.includes(value));
  const bodyBehavior = developmentSignals.some((value) => text.includes(value));

  if (headingOnlyContext) {
    return { developable: false, reason: "tema de negócio ou contexto, preservado somente no MVP" };
  }
  if (explicitBuild || explicitBehavior || featureNoun) {
    return { developable: true, reason: "capacidade ou comportamento de software identificado" };
  }
  if (bodyBehavior && /\b(?:resultado|entrega|capacidade|fluxo)\b/u.test(text)) {
    return { developable: true, reason: "entrega de software sugerida pelo trecho" };
  }
  return { developable: false, reason: "nenhuma capacidade ou comportamento de software identificado" };
}

function quotedTheme(theme) {
  return theme.trim().split(/\r?\n/gu).map((line) => `> ${line}`).join("\n");
}

function normalized(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function cleanValue(value) {
  return value
    .replace(/^[-*+]\s+/u, "")
    .replace(/^>\s?/u, "")
    .replace(/[`*_]/gu, "")
    .trim();
}

const labels = {
  problem: ["problema", "problema percebido", "dor", "necessidade"],
  person: ["pessoa", "pessoas", "publico", "publico-alvo", "usuario", "usuarios", "para quem", "quem usa", "destinado a"],
  result: ["resultado", "resultado esperado", "valor", "objetivo", "sucesso", "saida"],
  context: ["contexto", "jornada", "fluxo", "escopo"],
  menu: ["menus e navegacao principal", "menu", "menus", "navegacao", "navegacao principal"],
};

function labelValue(line, field) {
  const candidate = normalized(line).replace(/^#+\s*/u, "");
  const matches = labels[field].map(normalized).sort((left, right) => right.length - left.length);
  for (const label of matches) {
    if (candidate === label) return "";
    if (candidate.startsWith(`${label}:`)) return cleanValue(line.slice(line.indexOf(":") + 1));
    if (candidate.startsWith(`${label} -`)) return cleanValue(line.slice(line.indexOf("-") + 1));
  }
  return null;
}

function extractLabeledValue(theme, field) {
  const lines = theme.split(/\r?\n/gu);
  for (let index = 0; index < lines.length; index += 1) {
    const direct = labelValue(lines[index], field);
    if (direct) return direct;
    if (direct === null) continue;

    const heading = lines[index].replace(/^\s*#+\s*/u, "").trim();
    if (!labels[field].some((label) => normalized(heading) === normalized(label))) continue;
    const collected = [];
    for (let next = index + 1; next < lines.length; next += 1) {
      if (/^\s*#{1,6}\s+/u.test(lines[next])) break;
      const value = cleanValue(lines[next]);
      if (value) collected.push(value);
    }
    if (collected.length) return collected.join("\n");
  }
  return null;
}

function extractObviousValue(theme, field) {
  const labeled = extractLabeledValue(theme, field);
  if (labeled) return { value: labeled, reason: "rótulo explícito no trecho" };

  const candidates = theme.split(/\r?\n/gu).map(cleanValue).filter(Boolean);
  const patterns = {
    problem: [/^(?:o|a)\s+(?:problema|dor|necessidade)\s+(?:e|é)\s+/iu, /\b(?:nao|não)\s+(?:consegue|conseguem|tem|têm|possui|possuem)\b/iu, /\bdificuldade\b/iu],
    person: [/^(?:para quem|destinado a|feito para|usuarios?|usuárias?|pessoas?)\b/iu],
    result: [/^(?:o sistema|a pessoa|o usuario|a usuaria|o usuário|a usuária)\s+(?:deve|consegue|conseguira|conseguirá)(?![\p{L}\p{N}_])/iu, /^(?:permitir|possibilitar|entregar|gerar|obter)\b/iu],
    context: [/^(?:durante|quando|ao|na|no|em)\b/iu],
    menu: [/\bmenus?\b/iu, /\bnavega(?:ção|cao)\b/iu],
  };
  const candidate = candidates.find((line) => patterns[field].some((pattern) => pattern.test(line)));
  return candidate ? { value: candidate, reason: "formulação inequívoca no trecho" } : null;
}

/** Remove o heading do tema para que a ideia registrada contenha só o conteúdo. */
function themeBody(theme) {
  return theme.replace(/^\s*#{1,6}\s+[^\r\n]*(?:\r?\n|$)/u, "").trim() || theme.trim();
}

function initialBacklogFields(theme) {
  const extracted = Object.fromEntries(Object.keys(labels).map((field) => [field, extractObviousValue(theme, field)]));
  const fields = {
    idea: themeBody(theme),
    problem: extracted.problem?.value ?? "Lacuna: o MVP não declara o problema percebido deste tema.",
    person: extracted.person?.value ?? "Lacuna: o MVP não identifica a pessoa afetada ou beneficiada deste tema.",
    result: extracted.result?.value ?? "Lacuna: o MVP não declara o resultado ou valor esperado deste tema.",
    context: extracted.context?.value ?? "Requisito importado de MVP.md e vinculado à milestone M01.",
    menu: extracted.menu?.value ?? "Lacuna: o MVP não declara os menus ou a navegação principal deste tema.",
  };
  const defaults = Object.entries(extracted)
    .filter(([, item]) => item)
    .map(([field, item]) => ({ field, value: item.value, reason: item.reason }));
  return { fields, defaults };
}

function automaticDefaults(defaults) {
  if (!defaults.length) return "## Defaults aplicados automaticamente\n\n- Nenhum default seguro encontrado; as lacunas permanecem para a entrevista.\n\n";
  return [
    "## Defaults aplicados automaticamente",
    "",
    "O importador aplicou somente respostas sustentadas pelo trecho do MVP:",
    "",
    ...defaults.map(({ field, value, reason }) => `- **${field}**: ${value} _(base: ${reason})_`),
    "",
    "Lacunas não preenchidas continuam abertas para a skill `specsfy-02-backlog`.",
    "",
  ].join("\n");
}

function mvpEvidence(theme) {
  return [
    "## Registros confirmados no MVP",
    "",
    "- Fonte de origem: `MVP.md`.",
    "- Milestone de origem: `specs/milestones/M01.md`.",
    "- Use o texto abaixo para preencher respostas já declaradas antes de formular perguntas.",
    "- Pergunte somente sobre lacuna, ambiguidade ou contradição que permaneça após a leitura.",
    "",
    "### Trecho importado",
    "",
    quotedTheme(theme),
    "",
  ].join("\n");
}

/** Divide o MVP por seções ou parágrafos sem inventar temas de produto. */
function themes(content) {
  const sections = content
    .split(/(?=^#{2,}\s+)/mu)
    .map((section) => section.trim())
    .filter((section) => section && section.replace(/^#\s+.*$/mu, "").trim());
  if (/^#{2,}\s+/mu.test(content) && sections.length) return sections;

  const paragraphs = content.split(/\r?\n\s*\r?\n/gu).map((item) => item.trim()).filter(Boolean);
  return paragraphs.length ? paragraphs : [content.trim()];
}

async function resolveSuperprojectRoot(root) {
  try {
    const { stdout } = await execFileAsync("git", ["-C", root, "rev-parse", "--show-superproject-working-tree"], { encoding: "utf8" });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

async function readMvpSource(root) {
  const localSource = join(root, "MVP.md");
  try {
    return { content: await readFile(localSource, "utf8"), source: localSource };
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const superprojectRoot = await resolveSuperprojectRoot(root);
  if (!superprojectRoot) fail("MVP.md não encontrado na raiz do projeto");
  const source = join(superprojectRoot, "MVP.md");
  try {
    return { content: await readFile(source, "utf8"), source };
  } catch (error) {
    if (error?.code === "ENOENT") fail("MVP.md não encontrado no projeto nem no repositório pai");
    throw error;
  }
}

async function run(script, args) {
  const { stdout } = await execFileAsync("node", [script, ...args], { encoding: "utf8" });
  return stdout.trim();
}

function replaceOnce(content, needle, value) {
  if (!content.includes(needle)) return content;
  return content.replace(needle, () => value);
}

function automaticAnswers(defaults) {
  return defaults.length
    ? defaults.map(({ field, value, reason }) => `- **${field}**: ${value} _(base: ${reason})_`).join("\n")
    : "- Nenhuma resposta automática segura encontrada.";
}

function openQuestions(fields) {
  const missing = Object.entries(fields)
    .filter(([field, value]) => ["problem", "person", "result", "menu"].includes(field) && value.startsWith("Lacuna:"))
    .map(([, value]) => `- ${value.replace(/^Lacuna:/u, "Pendente:")}`);
  return missing.length ? missing.join("\n") : "- Nenhuma lacuna nesses campos; validar demais escolhas durante o refinamento.";
}

/** Preenche a spec Draft sem escolher arquitetura ou inventar requisitos ausentes. */
function renderDraftSpec(content, title, backlogPath, fields, defaults) {
  const pending = (value) => value.startsWith("Lacuna:") ? value.replace(/^Lacuna:/u, "Pendente:") : value;
  const actor = pending(fields.person);
  const problem = pending(fields.problem);
  const result = pending(fields.result);
  const menu = pending(fields.menu);
  const idea = fields.idea;
  let rendered = content
    .replaceAll("| Milestones | |", "| Milestones | M01 |")
    .replaceAll("| Interface para pessoas | A definir |", "| Interface para pessoas | Pendente: o MVP não informa se há interface para pessoas. |")
    .replaceAll("[Dor observável e contexto.]", () => problem)
    .replaceAll("[Mudança percebida pelo usuário ou negócio.]", () => result)
    .replaceAll("[Capacidade incluída.]", () => idea)
    .replaceAll("[Limite explícito.]", "O MVP não declarou limite adicional; manter o escopo deste tema.")
    .replaceAll("[Ator]", () => actor)
    .replaceAll("[Menu principal e menus secundários, seus itens, destinos ou rotas, permissões e comportamento responsivo. Se não houver menu, declare como a pessoa chega às telas e por que a navegação direta é suficiente.]", () => menu)
    .replaceAll("[objetivo, permissões ou responsabilidade]", "Executa ou recebe o resultado descrito no MVP; permissões a confirmar.")
    .replaceAll("[título]", () => title)
    .replaceAll("[capacidade]", () => idea)
    .replaceAll("[valor]", () => result)
    .replaceAll("[capacidade observável]", () => title)
    .replaceAll("[estado inicial]", "O tema do MVP está disponível para ser executado.")
    .replaceAll("[ação]", () => idea)
    .replaceAll("[resultado observável]", () => result)
    .replaceAll("[contexto alternativo]", "O fluxo recebe os dados previstos no tema do MVP.")
    .replaceAll("[regra observável]", "O sistema preserva o resultado descrito no MVP.")
    .replaceAll("[condição de falha ou limite]", "Uma informação necessária ainda não está declarada no MVP.")
    .replaceAll("[tratamento observável]", "O sistema registra a lacuna e não inventa uma resposta.")
    .replaceAll("O sistema deve [comportamento verificável].", `O sistema deve executar ${idea} e produzir ${result}.`)
    .replaceAll("[pergunta investigada] → [conclusão e impacto].", `Leitura de ${backlogPath} → os defaults foram reaproveitados; lacunas permanecem em Draft.`)
    .replaceAll("[Código, documento, stakeholder ou “Nenhuma fonte externa”.]", `MVP.md e ${backlogPath}.`)
    .replaceAll("[Pergunta material] → **A**: [resposta incorporada].", automaticAnswers(defaults))
    .replaceAll("[Pergunta bloqueante ou “Nenhuma”.]", openQuestions(fields))
    .replaceAll("[Stack, arquitetura e convenções encontradas no repositório.]", "Não analisadas durante a importação; nenhuma implementação é executada.")
    .replaceAll("[Framework, roteamento, componentes, estilos, formulários, testes, telas atuais afetadas e fontes locais observadas. Explique “A confirmar” quando a stack não definir a camada.]", "A confirmar em etapa posterior; esta importação não escolhe stack.")
    .replaceAll("[Condição] → [comportamento observável].", "Lacuna material → manter a spec como Draft e perguntar somente no refinamento.");
  rendered = replaceOnce(rendered, "- [Métrica mensurável com alvo.]", "- Métrica e alvo a confirmar; o MVP não declarou medida observável.");
  rendered = replaceOnce(rendered, "- [Fora de escopo]", "- Fora de escopo não declarado no MVP; confirmar antes de promover o gate.");
  return markPending(rendered);
}

/**
 * Troca os placeholders `[...]` restantes por `Pendente: ...`, sem tocar nas
 * linhas de tarefa (`- [ ] T001 [TEST] ...`, com qualquer marcador) nem nos
 * blocos de código, que perderiam o checkbox e as tags.
 */
function markPending(content) {
  let fenced = false;
  return content.split("\n").map((line) => {
    if (/^\s*(```|~~~)/u.test(line)) {
      fenced = !fenced;
      return line;
    }
    if (fenced || /^\s*- \[[ xX~!]\]/u.test(line)) return line;
    return line.replace(/\[([^\]\r\n]+)\]/gu, "Pendente: $1");
  }).join("\n");
}

async function createDraftSpec(root, title, backlogPath, fields, defaults) {
  const specPath = await run(specScript, ["--title", title, "--root", root]);
  const content = await readFile(specPath, "utf8");
  const rendered = renderDraftSpec(content, title, backlogPath, fields, defaults);
  await writeFile(specPath, rendered, "utf8");
  return specPath;
}

async function createMilestone(root, source, content, developmentThemes) {
  const destination = join(root, "specs", "milestones", "M01.md");
  await mkdir(dirname(destination), { recursive: true });
  const hash = createHash("sha256").update(content).digest("hex");
  const milestone = [
    "# Milestone 1.0",
    "",
    "| Metadado | Valor |",
    "| --- | --- |",
    "| Status | Importada de MVP.md |",
    `| Origem | \`${relative(root, source) || "MVP.md"}\` |`,
    `| Integridade da origem | SHA-256 \`${hash}\` |`,
    "",
    "## Triagem da importação",
    "",
    `- Requisitos de desenvolvimento importados: ${developmentThemes.length}.`,
    "- Contexto de negócio, posicionamento, público, métricas e demais temas não técnicos permanecem somente em `MVP.md`.",
    "",
    "## Proveniência e próximos passos",
    "",
    "Cada requisito importado gera diretamente um backlog e uma spec Draft.",
    "A importação não cria Inboxes e não reproduz conteúdo de negócio no Specsfy.",
    "",
  ].join("\n");
  try {
    await writeFile(destination, milestone, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    if (error?.code === "EEXIST") fail("a milestone 1.0 já existe e não será sobrescrita");
    throw error;
  }
  return destination;
}


/* ------------------------------------------------------------------------ */
/* Formato estruturado da skill specsfy-00-mvp (igual a `specsfy milestones  */
/* import-mvp`, em src/domain/v2/mvp-import.ts do specsfy-cli).            */
/* ------------------------------------------------------------------------ */

const MVP_ID = /\bMVP-(\d{3,})\b/u;

/** Separa o MVP.md nas seções `##`, pela chave do título normalizado. */
function mvpSections(content) {
  const sections = new Map();
  let current = null;
  const flush = () => {
    if (current && !sections.has(normalized(current.title))) sections.set(normalized(current.title), { title: current.title, body: current.body.join("\n") });
  };
  for (const line of content.split(/\r?\n/u)) {
    const heading = /^##\s+(.+?)\s*#*\s*$/u.exec(line);
    if (heading && !line.startsWith("###")) {
      flush();
      current = { title: heading[1], body: [] };
    } else if (current) current.body.push(line);
  }
  flush();
  return sections;
}

/** Lê a primeira tabela Markdown da seção, com cabeçalhos sem acento. */
function parseTable(body) {
  const rows = body.split(/\r?\n/u).filter((line) => /^\s*\|.*\|\s*$/u.test(line));
  if (rows.length < 2) return [];
  const cells = (line) => line.trim().replace(/^\|/u, "").replace(/\|$/u, "").split("|").map((cell) => cell.trim());
  const headers = cells(rows[0]).map(normalized);
  return rows.slice(1)
    .filter((line) => !/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/u.test(line))
    .map((line) => Object.fromEntries(cells(line).map((cell, index) => [headers[index] ?? String(index), cell])));
}

const listOf = (value) => (value ?? "").replace(/`/gu, "").split(/,|;|\s+e\s+/u).map((item) => item.trim()).filter(Boolean);
const plain = (value) => (value ?? "").replace(/`/gu, "").trim();

/** Título curto: `**Cadastro de pacientes**:` logo depois do número e da situação. */
const SHORT_TITLE = /^\*\*([^*]+?)\*\*\s*[:—–-]?\s*([\s\S]*)$/u;

/** Itens da lista de `## Funcionalidades`, com situação, marca `[negócio]` e fontes. */
function parseFeatures(body) {
  const items = [];
  for (const raw of body.split(/\r?\n/u)) {
    const start = /^\s{0,3}(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/u.exec(raw);
    if (start) items.push({ text: start[1].trim() });
    else if (items.length && /^\s{2,}\S/u.test(raw)) items[items.length - 1].text += ` ${raw.trim()}`;
    else if (!raw.trim() && items.length) items.push({ text: "" });
  }
  return items.filter((item) => item.text).map(({ text }) => {
    const idMatch = MVP_ID.exec(text);
    const business = /\[\s*neg[oó]cio\s*\]/iu.test(text);
    const situation = (/`?\b(existente|parcial|planejada)\b`?/iu.exec(text.slice(0, 60))?.[1]?.toLowerCase() ?? "planejada");
    const [main, ...rest] = text.split(/\s+Fonte:\s+/u);
    const sources = rest.join(" ").split(/,\s*/u).map((item) => item.replace(/`/gu, "").replace(/\.$/u, "").trim()).filter(Boolean);
    const clean = (main ?? text)
      .replace(MVP_ID, "")
      .replace(/`?\[\s*neg[oó]cio\s*\]`?/iu, "")
      .replace(/^\s*`?(existente|parcial|planejada)`?\s*/iu, "")
      .replace(/\s+/gu, " ")
      .trim();
    const titled = SHORT_TITLE.exec(clean);
    const short = titled ? titled[1].trim() : null;
    return { id: idMatch ? `MVP-${idMatch[1]}` : null, short, text: titled ? titled[2].trim().charAt(0).toUpperCase() + titled[2].trim().slice(1) : clean, situation, business, sources };
  });
}

/** Item 1: o MVP.md usa o formato estruturado (mapas ou funcionalidades numeradas). */
function isStructuredMvp(content) {
  const sections = mvpSections(content);
  if (sections.has("mapa de telas") || sections.has("mapa de entidades")) return true;
  const features = sections.get("funcionalidades");
  return Boolean(features && parseFeatures(features.body).some((feature) => feature.id));
}

/** Itens 2 e 3: funcionalidades, telas, entidades, padrões, problema e papéis. */
function parseStructuredMvp(content) {
  const sections = mvpSections(content);
  const problemBody = sections.get("problema")?.body.trim() ?? "";
  const problem = problemBody ? problemBody.split(/\r?\n\s*\r?\n/u)[0].replace(/\s+/gu, " ").trim() : null;
  const roles = parseTable(sections.get("publico e papeis")?.body ?? sections.get("publico")?.body ?? "")
    .map((row) => ({ role: plain(row.papel), who: plain(row["quem e"]) }))
    .filter((row) => row.role);
  const features = parseFeatures(sections.get("funcionalidades")?.body ?? "");
  const screens = parseTable(sections.get("mapa de telas")?.body ?? "").map((row) => ({
    name: plain(row.tela),
    route: plain(row.rota),
    roles: listOf(row.papel),
    features: [...(row.funcionalidades ?? "").matchAll(/MVP-\d{3,}/gu)].map((match) => match[0]),
    variants: listOf(row.variacoes),
  })).filter((screen) => screen.name || screen.route);
  const entities = parseTable(sections.get("mapa de entidades")?.body ?? "").map((row) => ({
    name: plain(row.entidade), fields: listOf(row["campos principais"]), relations: plain(row.relacoes), states: listOf(row.estados),
  })).filter((entity) => entity.name);
  const patterns = parseTable(sections.get("padroes adotados")?.body ?? "").map((row) => ({
    subject: plain(row.assunto), pattern: plain(row.padrao), reason: plain(row.motivo), situation: plain(row.situacao),
  })).filter((pattern) => pattern.subject);
  return { problem, roles, features, screens, entities, patterns };
}

/** Artigos e preposições que nunca abrem nem fecham o slug de uma spec. */
const SLUG_STOPWORDS = new Set(["a", "o", "as", "os", "um", "uma", "uns", "umas", "de", "da", "do", "das", "dos", "em", "na", "no", "nas", "nos", "num", "numa", "por", "para", "pra", "com", "sem", "e", "ou", "ao", "aos", "pelo", "pela", "pelos", "pelas", "sob", "sobre", "entre", "ate", "que"]);

function slugWord(word) {
  return word.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/gu, "");
}

/**
 * Título do backlog e da spec: o título curto, quando o MVP.md tem um; sem
 * ele, a primeira oração até 60 caracteres, cortada numa palavra e sem
 * artigo nem preposição no fim. O número MVP-NNN não entra no título.
 * Igual a `featureTitle` de `src/domain/v2/mvp-import.ts` (promovaweb/specsfy-cli).
 */
function featureTitle(feature) {
  if (feature.short) return feature.short;
  const first = feature.text.split(/(?<=[.;])\s/u)[0].replace(/[.;]$/u, "");
  let short = "";
  for (const word of first.split(/\s+/u)) {
    if ((short + " " + word).trim().length > 60) break;
    short = `${short} ${word}`.trim();
  }
  if (short.length < first.length) {
    const kept = short.split(" ");
    while (kept.length > 1 && SLUG_STOPWORDS.has(slugWord(kept[kept.length - 1]))) kept.pop();
    short = kept.join(" ").replace(/[,;:]$/u, "");
  }
  const title = (short || first.slice(0, 60)).trim();
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : (feature.id ?? "MVP");
}

/**
 * Slug do backlog e da spec: o título curto inteiro ou, sem ele, no máximo
 * cinco palavras do título, sem artigo nem preposição nas pontas e sem o
 * prefixo mvp-NNN. Igual a `featureSlug` de `src/domain/v2/mvp-import.ts` (promovaweb/specsfy-cli).
 */
function featureSlug(feature) {
  const words = featureTitle(feature).normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean);
  while (words.length && SLUG_STOPWORDS.has(words[0])) words.shift();
  const kept = feature.short ? words : words.slice(0, 5);
  while (kept.length > 1 && SLUG_STOPWORDS.has(kept[kept.length - 1])) kept.pop();
  return kept.join("-") || (feature.id ?? "mvp").toLowerCase();
}

/** Entidades do mapa cujo nome (ou plural) aparece no texto da funcionalidade. */
function entitiesOf(feature, entities) {
  const text = normalized(feature.text);
  return entities.filter((entity) => {
    const name = normalized(entity.name).replace(/[.*+?^${}()|[\]\\]/gu, "\\async function main() {");
    return new RegExp(`\\b${name}(?:s|es)?\\b`, "u").test(text);
  });
}

function insertAfterHeading(content, heading, lines) {
  if (!lines.length) return content;
  const index = content.indexOf(`\n${heading}\n`);
  if (index < 0) return content;
  const end = index + heading.length + 2;
  return `${content.slice(0, end)}\n${lines.join("\n")}\n${content.slice(end)}`;
}

function screenLine(screen) {
  const parts = [`**${screen.name}**`, screen.route ? `rota \`${screen.route}\`` : null, screen.roles.length ? `papel ${screen.roles.join(", ")}` : null, screen.variants.length ? `variações: ${screen.variants.join(", ")}` : null];
  return `- ${parts.filter(Boolean).join(" — ")} (Mapa de telas do \`MVP.md\`).`;
}

/** Bloco das duas fases da spec no fluxo mockup-first. */
function phasesBlock(screens) {
  const routes = screens.map((screen) => `\`${screen.route}\``).filter((route) => route !== "``");
  return [
    "#### Fases do fluxo mockup-first",
    "",
    `- **Fase de interface (\`mockup\`)**: páginas Inertia, componentes, stories e dados falsos${routes.length ? ` das telas ${routes.join(", ")}` : ""}. As tarefas desta fase não criam código de servidor.`,
    "- **Fase de servidor (`backend`)**: liberada só depois da aprovação do mockup (`mockup.approvedAt`). O contrato vem de `specsfy backend contract` e cobre persistência, regras, rotas de escrita, validação e testes de servidor.",
  ];
}

/** Item 3: preenche só o que o MVP responde; os placeholders do modelo ficam para o refinamento. */
function renderImportedSpec(content, { feature, mvp, screens, entities, phases }) {
  let rendered = content
    .replaceAll("| Milestones | |", "| Milestones | M01 |")
    .replaceAll("[Dor observável e contexto.]", () => mvp.problem ?? "Pendente: o MVP não declara o problema.")
    .replaceAll("[Mudança percebida pelo usuário ou negócio.]", () => feature.text)
    .replaceAll("[Capacidade incluída.]", () => `${feature.id}: ${feature.text}`);
  rendered = insertAfterHeading(rendered, "#### Telas e responsabilidades", screens.map(screenLine));
  rendered = insertAfterHeading(rendered, "#### Entidades", entities.map((entity) => `- **${entity.name}** (Mapa de entidades do \`MVP.md\`): campos ${entity.fields.join(", ") || "a definir"}; relações: ${entity.relations || "a definir"}; estados: ${entity.states.join(", ") || "a definir"}.`));
  rendered = insertAfterHeading(rendered, "### 4. Princípios e restrições do projeto", mvp.patterns.length
    ? ["Padrões adotados no `MVP.md` (a pessoa pode trocar qualquer um):", "", ...mvp.patterns.map((pattern) => `- **${pattern.subject}**: ${pattern.pattern}${pattern.reason ? `, porque ${pattern.reason}` : ""}${pattern.situation ? ` (${pattern.situation})` : ""}.`), ""]
    : []);
  if (feature.situation === "parcial") {
    rendered = insertAfterHeading(rendered, "#### Contexto existente", [`- A funcionalidade ${feature.id} está \`parcial\` no \`MVP.md\`: a spec termina o que falta.${feature.sources.length ? ` Fontes: ${feature.sources.map((item) => `\`${item}\``).join(", ")}.` : ""}`]);
  }
  if (phases) rendered = insertAfterHeading(rendered, "### 14. Tarefas", phasesBlock(screens));
  return rendered;
}

function evidenceBlock(feature, screens, entities) {
  return [
    "## Registros confirmados no MVP",
    "",
    `- Funcionalidade: ${feature.id} (\`${feature.situation}\`) ${feature.text}`,
    ...(screens.length ? [`- Telas: ${screens.map((screen) => `${screen.name} (\`${screen.route}\`)`).join(", ")}.`] : ["- Telas: nenhuma no Mapa de telas (rotina, integração ou e-mail)."]),
    ...(entities.length ? [`- Entidades: ${entities.map((entity) => entity.name).join(", ")}.`] : []),
    ...(feature.sources.length ? [`- Fontes no código: ${feature.sources.map((item) => `\`${item}\``).join(", ")}.`] : []),
    "- Fonte de origem: `MVP.md`. Milestone de origem: `specs/milestones/M01.md`.",
    "",
  ].join("\n");
}

/** Item 5: linha `| MVP |` do backlog, logo abaixo de `| Status |`. */
function setBacklogMvp(content, id) {
  if (/^\|\s*MVP\s*\|[^\n]*\|\s*$/imu.test(content)) return content.replace(/^(\|\s*MVP\s*\|\s*)([^|]*?)(\s*\|\s*)$/imu, (_row, before, _cell, after) => `${before}${id}${after}`);
  const status = /^\|\s*Status\s*\|[^\n]*\|\s*$/imu.exec(content);
  if (!status) return content;
  const end = status.index + status[0].length;
  return `${content.slice(0, end)}\n| MVP | ${id} |${content.slice(end)}`;
}

/** Item 4: fluxo do projeto em `.specsfy/project.json` (`classic` sem o arquivo). */
async function projectFlow(root) {
  try {
    const data = JSON.parse(await readFile(join(root, ".specsfy", "project.json"), "utf8"));
    return data.flow === "mockup-first" ? "mockup-first" : "classic";
  } catch {
    return "classic";
  }
}

/** Item 4: grava `mvp`, `screens`, `entities` e, no mockup-first, `phases` no `spec.json`. */
async function writeSpecJson(specPath, feature, screens, entities, phases) {
  const path = join(dirname(specPath), "spec.json");
  let data;
  try {
    data = JSON.parse(await readFile(path, "utf8"));
  } catch {
    data = { schema: "specsfy.spec/1", spec: basename(dirname(specPath)).match(/^\d+/u)?.[0] ?? basename(dirname(specPath)), tasks: {}, stages: {}, reviews: [] };
  }
  data.mvp = [...new Set([...(Array.isArray(data.mvp) ? data.mvp : []), feature.id])];
  data.screens = screens.map((screen) => ({ route: screen.route, name: screen.name, roles: screen.roles, variants: screen.variants }));
  data.entities = entities.map((entity) => entity.name);
  if (phases) {
    data.phases = {
      interface: { phase: "mockup", routes: screens.map((screen) => screen.route).filter(Boolean) },
      backend: { phase: "backend", requires: "mockup.approvedAt" },
    };
  }
  await writeFile(path, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

async function createStructuredMilestone(root, source, content, mvp, items, skipped, business, phases) {
  const destination = join(root, "specs", "milestones", "M01.md");
  await mkdir(dirname(destination), { recursive: true });
  const hash = createHash("sha256").update(content).digest("hex");
  const milestone = [
    "# Milestone 1.0",
    "",
    "| Metadado | Valor |",
    "| --- | --- |",
    "| Status | Importada de MVP.md |",
    `| Origem | \`${relative(root, source) || "MVP.md"}\` |`,
    `| Integridade da origem | SHA-256 \`${hash}\` |`,
    "",
    "## Triagem da importação",
    "",
    `- Funcionalidades importadas: ${items.length} (${items.map((item) => item.mvp).join(", ") || "nenhuma"}).`,
    `- Funcionalidades \`existente\`, sem backlog nem spec de construção: ${skipped.length ? skipped.map((item) => item.mvp ?? item.title).join(", ") : "nenhuma"}.`,
    `- Itens de negócio, mantidos só no \`MVP.md\`: ${business.length}.`,
    `- Mapa de telas: ${mvp.screens.length} tela(s). Mapa de entidades: ${mvp.entities.length} entidade(s). Padrões adotados: ${mvp.patterns.length}.`,
    phases ? "- Fluxo `mockup-first`: cada spec separa a fase de interface da fase de servidor." : "- Fluxo `classic`: as specs seguem o modelo padrão.",
    "",
    "## Proveniência e próximos passos",
    "",
    "Cada funcionalidade `parcial` ou `planejada` gera um backlog e uma spec Draft.",
    "A importação não cria Inboxes e não reproduz conteúdo de negócio no Specsfy.",
    "",
  ].join("\n");
  try {
    await writeFile(destination, milestone, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    if (error?.code === "EEXIST") fail("a milestone 1.0 já existe e não será sobrescrita");
    throw error;
  }
  return destination;
}

/** Importação do formato estruturado, com a mesma saída do binário. */
async function importStructured(root, source, content) {
  const mvp = parseStructuredMvp(content);
  const flow = await projectFlow(root);
  const phases = flow === "mockup-first";
  const business = mvp.features.filter((feature) => feature.business).map((feature) => feature.text);
  const skipped = mvp.features
    .filter((feature) => !feature.business && feature.situation === "existente")
    .map((feature) => ({ mvp: feature.id, title: feature.id ? featureTitle(feature) : feature.text, reason: "existente: the system already does it; no construction spec" }));
  const build = mvp.features.filter((feature) => !feature.business && feature.situation !== "existente" && feature.id);
  for (const feature of mvp.features.filter((item) => !item.business && item.situation !== "existente" && !item.id)) {
    skipped.push({ mvp: null, title: feature.text, reason: "no MVP-NNN number: number the feature to import it" });
  }
  const pending = build.map((feature) => ({
    feature,
    title: featureTitle(feature),
    slug: featureSlug(feature),
    screens: mvp.screens.filter((screen) => screen.features.includes(feature.id)),
    entities: entitiesOf(feature, mvp.entities),
  }));
  const milestone = await createStructuredMilestone(root, source, content, mvp, pending.map(({ feature }) => ({ mvp: feature.id })), skipped, business, phases);
  const items = [];
  for (const { feature, title, slug, screens, entities } of pending) {
    const roles = [...new Set(screens.flatMap((screen) => screen.roles))];
    const person = roles.length
      ? roles.map((role) => {
        const known = mvp.roles.find((row) => normalized(row.role) === normalized(role));
        return known?.who ? `${role} (${known.who})` : role;
      }).join(", ")
      : "Lacuna: o Mapa de telas não indica o papel desta funcionalidade.";
    const backlog = resolve(root, await run(backlogScript, [
      "--title", title,
      "--slug", slug,
      "--idea", `${feature.id} ${feature.text}`,
      "--problem", mvp.problem ?? "Lacuna: o MVP não declara o problema.",
      "--person", person,
      "--result", feature.text,
      "--context", `Funcionalidade ${feature.id} (${feature.situation}) importada de MVP.md e vinculada à milestone M01.`,
      "--root", root,
    ]));
    const spec = resolve(root, await run(specScript, ["--title", title, "--slug", slug, "--root", root]));
    await writeFile(spec, renderImportedSpec(await readFile(spec, "utf8"), { feature, mvp, screens, entities, phases }), "utf8");
    const specRelative = relative(root, spec);
    let backlogContent = await readFile(backlog, "utf8");
    backlogContent = backlogContent
      .replace("| Status | Captured |", "| Status | Promoted |")
      .replace("| Milestones | |", "| Milestones | M01 |")
      .replace("| Spec promovida | Nenhuma |", () => `| Spec promovida | \`${specRelative}\` |`)
      .replace("## Referências relacionadas\n", () => `${evidenceBlock(feature, screens, entities)}\n## Referências relacionadas\n`);
    await writeFile(backlog, setBacklogMvp(backlogContent, feature.id), "utf8");
    await writeSpecJson(spec, feature, screens, entities, phases);
    items.push({
      title,
      mvp: feature.id,
      situation: feature.situation,
      backlog: relative(root, backlog),
      spec: specRelative,
      screens: screens.map((screen) => screen.route),
      entities: entities.map((entity) => entity.name),
      reason: `${feature.situation} feature of MVP.md`,
    });
  }
  return {
    milestone: relative(root, milestone),
    source: relative(root, source) || "MVP.md",
    flow,
    phases,
    items,
    skipped,
    business,
    counts: { features: mvp.features.length, screens: mvp.screens.length, entities: mvp.entities.length, patterns: mvp.patterns.length },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = resolve(args.root ?? process.cwd());
  const { content, source } = await readMvpSource(root);
  if (!content.trim()) fail("MVP.md não pode estar vazio");
  if (containsSensitiveData(content)) fail("MVP.md contém dado sensível aparente; remova-o antes de importar");
  if (isStructuredMvp(content)) {
    console.log(JSON.stringify(await importStructured(root, source, content), null, 2));
    return;
  }

  const developmentThemes = themes(content)
    .map((theme, index) => ({ theme, title: titleFromTheme(theme, index + 1), classification: classifyTheme(theme, index + 1) }))
    .filter(({ classification }) => classification.developable);
  const milestone = await createMilestone(root, source, content, developmentThemes);
  const created = [];

  for (const { theme, title, classification } of developmentThemes) {
    const extracted = initialBacklogFields(theme);
    const backlog = await run(backlogScript, [
      "--title", title,
      "--idea", extracted.fields.idea,
      "--problem", extracted.fields.problem,
      "--person", extracted.fields.person,
      "--result", extracted.fields.result,
      "--context", extracted.fields.context,
      "--root", root,
    ]);
    const backlogContent = await readFile(backlog, "utf8");
    const backlogRelative = relative(root, backlog);
    await writeFile(backlog, backlogContent.replace(
      "## Referências relacionadas\n\n- Nenhuma referência relevante encontrada.",
      `${automaticDefaults(extracted.defaults)}${mvpEvidence(theme)}\n## Referências relacionadas\n\n- Fonte de origem: \`MVP.md\`.\n- Milestone de origem: \`specs/milestones/M01.md\`.\n- Refinamento obrigatório: \`specsfy-02-backlog\` somente para lacunas, ambiguidades ou contradições antes de promoção.`,
    ), "utf8");
    const specPath = await createDraftSpec(
      root,
      title,
      backlogRelative,
      extracted.fields,
      extracted.defaults,
    );
    const completedBacklog = await readFile(backlog, "utf8");
    await writeFile(backlog, completedBacklog
      .replace("| Status | Captured |", "| Status | Promoted |")
      .replace("| Spec promovida | Nenhuma |", () => `| Spec promovida | \`${relative(root, specPath)}\` |`), "utf8");
    created.push({
      title,
      backlog: backlogRelative,
      spec: relative(root, specPath),
      reason: classification.reason,
      defaults: extracted.defaults,
    });
  }

  console.log(JSON.stringify({ milestone: relative(root, milestone), items: created }, null, 2));
}

main().catch((error) => {
  console.error(`erro: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
