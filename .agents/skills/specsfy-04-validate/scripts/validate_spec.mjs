#!/usr/bin/env node
/** Valida o contrato estrutural Specsfy/2.0. */
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseGateTasks, parseSpecIds } from "../../specsfy-05-tasks/scripts/parse_tasks.mjs";

const args = process.argv.slice(2);
const input = args.find((arg) => !arg.startsWith("--"));
const draft = args.includes("--allow-draft");
const asJson = args.includes("--json");
const sections = ["Problema e resultado", "Research e esclarecimentos", "Escopo e atores", "Princípios e restrições do projeto", "Histórias de usuário", "Cenários BDD de aceite", "Requisitos", "Plano técnico", "Modelo de dados", "Interfaces e contratos", "Estratégia TDD", "Plano de testes e rastreabilidade", "Validações", "Tarefas", "Ordem de execução", "Dependências, riscos e suposições", "Decisões", "Definition of Done"];
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const field = (body, key) => body.match(new RegExp(`^\\|\\s*${escape(key)}\\s*\\|\\s*(.+?)\\s*\\|\\s*$`, "im"))?.[1]?.trim();
function minimumBddErrors(body, declarations, ids) {
  const covered = new Map();
  for (const [index, id] of ids.AC.entries()) {
    const next = declarations.get(ids.AC[index + 1]);
    const chunk = body.slice(declarations.get(id).index, next?.index);
    const refs = chunk.match(/\*\*Cobre\*\*:\s*([^\n]+)/i)?.[1]?.match(/\b(?:US|FR|NFR)-\d{3,}\b/g) ?? [];
    for (const ref of refs) covered.set(ref, new Set([...(covered.get(ref) ?? []), id]));
  }
  const errors = [];
  for (const kind of ["US", "FR", "NFR"]) for (const id of ids[kind]) {
    const count = covered.get(id)?.size ?? 0;
    if (count < 3) errors.push(`${id} possui ${count} cenários BDD; mínimo exigido: 3.`);
  }
  return errors;
}

const formOrAction = /\b(?:formulários?|aç(?:ão|ões)|bot(?:ão|ões))\b/i;
const crudOperations = new Map([
  ["listar", {
    control: /\bDataGrid\b/i,
    label: "DataGrid com coluna ID",
    terms: "`DataGrid` e `coluna ID`",
  }],
  ["consultar", {
    control: /\b(?:link|tela|DetailLists|aç(?:ão|ões)|bot(?:ão|ões))\b/i,
    action: /\b(?:consultar|consulta|detalhar|detalhe|DetailLists)\b/i,
    label: "acesso ao detalhe",
    terms: "`link`/`tela`/`DetailLists`/`ação`/`botão` e `consultar`/`detalhar`/`detalhe`",
  }],
  ["criar", {
    control: formOrAction, action: /\b(?:criar|criação|cadastrar|cadastro|incluir|inclusão)\b/i,
    label: "formulário ou ação de criação",
    terms: "`formulário`/`ação`/`botão` e `criar`/`criação`/`cadastrar`/`incluir`",
  }],
  ["editar", {
    control: formOrAction, action: /\b(?:editar|edição|alterar|alteração|atualizar|atualização)\b/i,
    label: "controle de edição",
    terms: "`formulário`/`ação`/`botão` e `editar`/`edição`/`alterar`/`atualizar`",
  }],
  ["apagar", {
    control: /\b(?:aç(?:ão|ões)|bot(?:ão|ões))\b/i,
    action: /\b(?:apagar|excluir|exclusão|remover|remoção)\b/i,
    label: "ação de exclusão",
    terms: "`ação`/`botão` e `apagar`/`excluir`/`exclusão`/`remover`",
  }],
]);

const nonComponentTerms = new Set([
  "datagrid", "pageheader", "detaillists", "crud", "contrato", "dec", "id",
  "react", "tailwind", "tailwindcss", "inertia", "laravel", "shadcn", "reui",
  "specsfy", "storybook", "viewspec", "typescript", "javascript", "php", "html", "css",
  "usar", "adotar", "substituir", "manter", "para", "quando", "como", "sem", "com",
  "em", "no", "na", "por", "pelo", "pela", "este", "esta", "esse", "essa", "sim", "não", "nao",
  "listar", "listagem", "consultar", "criar", "editar", "apagar", "coluna", "interface",
]);

/** Extrai nomes de componentes de listagem autorizados por uma DEC que cita o Contrato CRUD. */
function crudListingAlternatives(body) {
  const blocks = [];
  const lines = body.split(/\r?\n/u);
  let active = null;
  for (const line of lines) {
    if (/^\s*[-*+]\s+(?:\*\*)?DEC-\d{3,}(?:\*\*)?\s*[:—–-]/u.test(line) || /^#{3,6}\s+DEC-\d{3,}\b/u.test(line)) {
      if (active) blocks.push(active.join("\n"));
      active = [line];
      continue;
    }
    if (active) {
      if (/^#{1,6}\s/u.test(line) || /^\s*[-*+]\s+/u.test(line) || !line.trim()) {
        blocks.push(active.join("\n"));
        active = null;
      } else {
        active.push(line);
      }
    }
  }
  if (active) blocks.push(active.join("\n"));

  const found = [];
  const seen = new Set();
  const add = (candidate) => {
    const clean = candidate.trim().replace(/[.,;:!?]+$/u, "");
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || nonComponentTerms.has(key)) return;
    if (/^(?:DEC|US|FR|NFR|AC|T)\d+$/i.test(clean)) return;
    seen.add(key);
    found.push(clean);
  };

  for (const block of blocks) {
    if (!/\bContrato\s+CRUD\b/iu.test(block)) continue;
    for (const match of block.matchAll(/`([A-Za-z][A-Za-z0-9_./-]*)`/gu)) add(match[1]);
    for (const match of block.matchAll(/\b([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*)\b/gu)) add(match[1]);
  }
  return found;
}

function affirmativeControl(text, pattern, extra = /.*/) {
  return text.split(/[.!?;\r\n]+/).some((clause) =>
    pattern.test(clause) && extra.test(clause) && !/\b(?:n(?:ã|a)o|nem|sem)\b/i.test(clause));
}

function crudErrors(content, body, status, tasks) {
  const prefix = "Interface para pessoas: Contrato CRUD";
  const alternatives = crudListingAlternatives(body);
  const listingControl = alternatives.length
    ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${["DataGrid", ...alternatives].map(escape).join("|")})(?![\\p{L}\\p{N}_])`, "iu")
    : crudOperations.get("listar").control;
  const listingTerms = alternatives.length
    ? `${["DataGrid", ...alternatives].map((name) => `\`${name}\``).join(" ou ")} e \`coluna ID\``
    : crudOperations.get("listar").terms;
  const listingLabel = alternatives.length
    ? `${["DataGrid", ...alternatives].join(" ou ")} com coluna ID`
    : crudOperations.get("listar").label;

  const declaration = /^[ \t]*(?:[-*][ \t]+)?(?:\*\*Operações\*\*:|\*\*Operações:\*\*|Operações:)[ \t]*(.*)$/gim;
  const declarations = [...content.matchAll(declaration)];
  if (!declarations.length) {
    return [/PageHeader/i, listingControl, /\bID\b/, /editar/i, /apagar/i].every(pattern => pattern.test(content))
      ? []
      : [`${prefix} precisa declarar PageHeader, DataGrid, ID, editar e apagar.`];
  }

  const operations = declarations[0][1].toLowerCase().split(",").map(operation => operation.trim());
  if (declarations.length !== 1 || new Set(operations).size !== operations.length ||
      operations.some(operation => !crudOperations.has(operation))) {
    return [`${prefix} exige uma linha Operações com itens distintos: listar, consultar, criar, editar, apagar.`];
  }

  const controls = content.replace(declaration, "");
  const errors = [];
  if (!affirmativeControl(controls, /\bPageHeader\b/i)) errors.push(`${prefix} precisa declarar PageHeader.`);

  const entries = new Map();
  for (const line of controls.split(/\r?\n/)) {
    const entry = line.match(/^[ \t]*[-*][ \t]+(?:\*\*([\p{L}]+)\*\*|([\p{L}]+)):[ \t]*(.*)$/iu);
    if (!entry) continue;
    const operation = (entry[1] ?? entry[2]).toLowerCase();
    if (!crudOperations.has(operation) && !/\bTarefa:/i.test(entry[3])) continue;
    if (!operations.includes(operation)) {
      errors.push(`${prefix}: entrada para operação não declarada: ${operation}.`);
      continue;
    }
    if (!entries.has(operation)) entries.set(operation, []);
    entries.get(operation).push(entry[3]);
  }

  const resolveTasks = tasks.length > 0 || !["Draft", "Defined"].includes(status) ||
    field(body, "Plan Gate") === "Passed";
  for (const operation of operations) {
    const base = crudOperations.get(operation);
    const control = operation === "listar" ? listingControl : base.control;
    const action = base.action;
    const label = operation === "listar" ? listingLabel : base.label;
    const terms = operation === "listar" ? listingTerms : base.terms;
    const rows = entries.get(operation) ?? [];
    if (rows.length !== 1) {
      errors.push(`${prefix}: ${operation} exige uma entrada com ${label} e a tarefa da seção 14 (termos esperados: ${terms}).`);
      continue;
    }
    const entry = rows[0].match(/^(.+?)[ \t]+[—-][ \t]+Tarefa:[ \t]+(`?)(T\d{3,})\2\.?[ \t]*$/i);
    const description = entry?.[1] ?? rows[0];
    const id = entry?.[3].toUpperCase();
    if (!affirmativeControl(description, control, operation === "listar" ? /\bID\b/ : undefined)) {
      errors.push(`${prefix}: ${operation} exige ${label} (termos esperados: ${terms}).`);
    }
    if (!id) {
      errors.push(`${prefix}: ${operation} exige a referência Tarefa: TNNN.`);
    } else if (resolveTasks) {
      const matching = tasks.filter(task => task.id === id);
      const task = matching[0];
      if (matching.length !== 1 || !task.tags.has("CODE") || !task.refs.size ||
          !affirmativeControl(task.description, control, action)) {
        errors.push(`${prefix}: ${operation} exige que ${id} seja uma tarefa [CODE] da seção 14 que implemente ${label} (termos esperados: ${terms}).`);
      }
    }
  }
  return errors;
}

function hasMenuMapping(content) {
  const text = content.replaceAll("**", "").replaceAll("`", "");
  if (/\b(?:não há|não haverá|sem)\s+menus?\b/i.test(text)) {
    return /\b(?:rota|link|tela|acesso|navegação|diretamente)\b/i.test(text);
  }
  const menu = /\b(?:menus?|\w*sidebar)\b/i;
  const label = /\b(?:rótulo|item|itens)\b/i;
  const destination = /\b(?:destino|rota)[ \t]*:?[ \t]+[^\s—–;|]|(?:^|[\s(])\/[\w{]|(?:→|\bpara)\s+(?:\/|a\s+tela\b|o\s+painel\b)/i;
  return menu.test(text) && destination.test(text) &&
    (label.test(text) || /\bmenus?\s+(?:(?:principal|secundário)\s+)?com\s+\S/i.test(text));
}

/** Exige o contrato de interface e, quando aplicável, o contrato CRUD. */
function interfaceErrors(body, status, tasks) {
  const value = field(body, "Interface para pessoas");
  if (!value) return status === "Draft" ? [] : ["O cabeçalho deve informar se há Interface para pessoas."];
  if (status === "Draft" && /^(?:A definir|Pendente)\b/i.test(value)) return [];
  if (!/^(Sim|Não|Nao)\b/i.test(value)) {
    return ["Interface para pessoas deve começar com Sim, Não ou Nao."];
  }
  if (!/^Sim\b/i.test(value)) return [];

  const required = [
    "Interface para pessoas",
    "Stack e convenções de interface",
    "Telas e responsabilidades",
    "Fluxo de informação e navegação",
    "Menus e navegação principal",
    "Formulários e ações",
    "Composição e disposição",
    "Blocos React e componentes selecionados",
    "Estados e acessibilidade",
    "Revisão visual durante o desenvolvimento",
  ];
  if (/\b(?:CRUD|DataGrid|DetailLists|PageHeader)\b/i.test(body)) required.push("Contrato CRUD");
  const errors = [];
  for (const title of required) {
    const match = body.match(new RegExp(`^####\\s+${escape(title)}\\s*$`, "im"));
    if (!match) {
      errors.push(`Interface para pessoas: heading obrigatório ausente: ${title}.`);
      continue;
    }
    const next = body.slice(match.index + match[0].length).search(/^####\s+|^###\s+/m);
    const content = body.slice(match.index + match[0].length, next < 0 ? undefined : match.index + match[0].length + next);
    if (/\[(?:Tela|Como|Menu|Campos|Hierarquia|Loading|Sim ou Não)/i.test(content) || !content.trim()) {
      errors.push(`Interface para pessoas: ${title} precisa descrever o comportamento real.`);
    }
    if (title === "Menus e navegação principal" && !hasMenuMapping(content)) {
      errors.push("Interface para pessoas: Menus e navegação principal precisa mapear menus, itens e destinos, ou declarar por que não há menu.");
    }
    const visualChecks = [[/bordas/i, "bordas"], [/espaçamentos/i, "espaçamentos"], [/margens/i, "margens"], [/padding/i, "padding"], [/tipografia/i, "tipografia"]];
    if (title === "Revisão visual durante o desenvolvimento" && visualChecks.some(([pattern]) => !pattern.test(content))) {
      errors.push("Interface para pessoas: Revisão visual durante o desenvolvimento precisa conferir bordas, espaçamentos, margens, padding e tipografia.");
    }
    if (title === "Contrato CRUD") errors.push(...crudErrors(content, body, status, tasks));
  }
  return errors;
}

const DB_TYPES = new Set(["id", "bigincrements", "increments", "foreignid", "biginteger", "unsignedbiginteger", "bigint", "int", "integer", "unsignedinteger", "varchar", "string", "char", "text", "longtext", "bool", "boolean", "datetime", "timestamp", "timestamptz", "date", "time", "json", "jsonb", "uuid", "foreignuuid", "ulid", "decimal", "numeric", "float", "double", "enum"]);
const DB_ACTIONS = ["Criar", "Adicionar", "Alterar", "Remover", "Renomear"];
const DB_EMPTY = /^(—|–|-|)$/u;
/** Chaves aceitas pelo binário: forma curta e forma longa equivalente. */
const DB_KEYS = new Set(["pk", "primary", "uq", "unique", "ix", "index"]);
const DB_INDEX_KINDS = new Set(["indice", "unico", "primaria", "index", "unique", "primary", "ix", "uq", "pk"]);
const DB_NAME = /^[a-z_][a-z0-9_]*$/u;
/** `antigo → novo` (ou `antigo -> novo`) no Campo ou no Índice de uma linha `Renomear`. */
const renameParts = (value) => {
  const match = /^(\S+)\s*(?:→|->)\s*(\S+)$/u.exec(value ?? "");
  return match ? { from: match[1], to: match[2] } : null;
};
/** Item do cache com o nome antigo, ou já renomeado a partir dele. */
const findRenamed = (items, { from, to }) => (items ?? []).find((item) => item.name === from || (item.name === to && item.renamedFrom === from));
const plain = (value) => (value ?? "").normalize("NFD").replace(/[̀-ͯ]/gu, "").replace(/`/gu, "").trim().toLowerCase();
const rowCells = (line) => line.trim().replace(/^\|/u, "").replace(/\|$/u, "").split("|").map((cell) => cell.replace(/`/gu, "").trim());

/** Tabelas Markdown de um trecho: cabeçalho normalizado e linhas, sem as linhas de modelo (`[...]` ou `Pendente: ...`). */
function blockTables(text) {
  const lines = text.split("\n");
  const tables = [];
  for (let i = 0; i + 1 < lines.length; i += 1) {
    if (!lines[i].trim().startsWith("|") || !/^\s*\|?\s*:?-{3,}/u.test(lines[i + 1])) continue;
    const rows = [];
    let pending = 0;
    let j = i + 2;
    for (; j < lines.length && lines[j].trim().startsWith("|"); j += 1) {
      const row = rowCells(lines[j]);
      if (/^\[.*\]$/u.test(row[0] ?? "")) continue;
      if (/^Pendente\b/iu.test(row[0] ?? "")) { pending += 1; continue; }
      rows.push(row);
    }
    tables.push({ header: rowCells(lines[i]).map(plain).join("|"), rows, pending });
    i = j - 1;
  }
  return tables;
}

/** Raiz do projeto: o primeiro ancestral da spec com `.specsfy/`. */
function projectRoot(path) {
  let dir = dirname(path);
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, ".specsfy"))) return dir;
    dir = dirname(dir);
  }
  return null;
}

/** Cache `.specsfy/database.json` gravado pelo binário, ou null. */
function readDatabaseCache(root) {
  if (!root || !existsSync(join(root, ".specsfy/database.json"))) return null;
  try { return JSON.parse(readFileSync(join(root, ".specsfy/database.json"), "utf8")); } catch { return null; }
}

/** Confere o bloco `#### Banco de dados` da seção 9 contra o contrato lido pelo binário e o cache. */
function databaseBlockErrors(body, { cache = null, root = null, spec = null, allowPending = false, warnings = [] } = {}) {
  const section = /^###\s+(?:9\.\s+)?Modelo de dados\s*$/imu.exec(body);
  if (!section) return [];
  const rest = body.slice(section.index + section[0].length);
  const sectionText = rest.slice(0, /^#{1,3}\s/mu.exec(rest)?.index ?? rest.length);
  const block = /^####\s+Banco de dados\s*$/imu.exec(sectionText);
  if (!block) return [];
  const after = sectionText.slice(block.index + block[0].length);
  const text = after.slice(0, /^#{1,4}\s/mu.exec(after)?.index ?? after.length);
  const tables = blockTables(text);
  const prefix = "Banco de dados (seção 9)";
  if (!tables.length) return /n[ãa]o aplic[áa]vel/iu.test(text) ? [] : [`${prefix}: preencha a tabela de campos e a de índices ou declare “Não aplicável”.`];
  const errors = [];
  if (!allowPending && tables.some((table) => table.pending)) errors.push(`${prefix}: linhas \`Pendente\` ainda sem preenchimento; complete o bloco ou declare “Não aplicável”.`);
  const fields = tables.find((table) => table.header === "tabela|campo|tipo|nulo|padrao|chave|acao");
  const indexes = tables.find((table) => table.header === "tabela|indice|colunas|tipo|acao");
  for (const table of tables) if (table !== fields && table !== indexes) errors.push(`${prefix}: cabeçalho fora do contrato: ${table.header}. Use Tabela | Campo | Tipo | Nulo | Padrão | Chave | Ação ou Tabela | Índice | Colunas | Tipo | Ação.`);
  const cacheTables = new Map((cache?.tables ?? []).map((table) => [table.name, table]));
  const migrationCites = new Map();
  const citesSpec = (path) => {
    if (!migrationCites.has(path)) migrationCites.set(path, Boolean(spec && root && existsSync(join(root, path)) && readFileSync(join(root, path), "utf8").includes(`SPEC-${spec}`)));
    return migrationCites.get(path);
  };
  /** Item aplicado por migration que não nasceu desta spec. */
  const preexisting = (item) => {
    const migrations = (item?.origins ?? []).filter((origin) => origin.kind === "migration");
    return migrations.length > 0 && !migrations.some((origin) => citesSpec(origin.path));
  };
  const declared = new Set([...(fields?.rows ?? []).map((row) => row[0]), ...[...body.matchAll(/`([a-z_][a-z0-9_]*)\.[a-z_][a-z0-9_]*`/gu)].map((match) => match[1])]);
  for (const row of fields?.rows ?? []) {
    const [table, columnCell, type, nullable, , key, action] = row;
    const where = `${prefix}: ${table}.${columnCell}`;
    if (!DB_ACTIONS.includes(action)) { errors.push(`${where}: Ação "${action ?? ""}" inválida; use ${DB_ACTIONS.join(", ")}.`); continue; }
    const rename = renameParts(columnCell);
    if (rename && action !== "Renomear") errors.push(`${where}: a seta antigo → novo só cabe na Ação Renomear.`);
    if (!rename && action === "Renomear") warnings.push(`${where}: Renomear sem o nome antigo; escreva o Campo como antigo → novo.`);
    if (rename && ![rename.from, rename.to].every((name) => DB_NAME.test(name))) errors.push(`${where}: antigo → novo deve trazer dois nomes de campo.`);
    const column = rename?.to ?? columnCell;
    const typed = !["Remover", "Renomear"].includes(action) || !DB_EMPTY.test(type ?? "");
    const typeName = /^([A-Za-z_]\w*)\s*(?:\([^)]*\))?$/u.exec(type ?? "")?.[1]?.toLowerCase();
    if (typed && !DB_TYPES.has(typeName)) errors.push(`${where}: Tipo "${type ?? ""}" fora do vocabulário (id, string(20), decimal(8,2), enum(a,b), foreignId, timestamp, text, json, date...).`);
    if (!(["sim", "nao"].includes(plain(nullable)) || (!typed && DB_EMPTY.test(nullable ?? "")))) errors.push(`${where}: Nulo deve ser sim ou não.`);
    const keys = DB_EMPTY.test(key ?? "") ? [] : (key ?? "").toLowerCase().split(/\s*,\s*/u);
    for (const keyValue of keys) {
      const foreign = /^fk:([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/u.exec(keyValue);
      if (!DB_KEYS.has(keyValue) && !foreign) errors.push(`${where}: Chave "${keyValue}" inválida; use pk, uq, ix, fk:tabela.coluna ou — (primary, unique e index são equivalentes).`);
      if (foreign && !declared.has(foreign[1]) && !cacheTables.has(foreign[1])) errors.push(`${where}: fk aponta para ${foreign[1]}, que não existe no bloco nem no cache.`);
    }
    if (!cache) continue;
    const cached = cacheTables.get(table);
    if (action === "Renomear" && rename) {
      if (!cached) errors.push(`${where}: Ação Renomear, mas a tabela ${table} não existe no cache; rode \`specsfy database sync\`.`);
      else if (!findRenamed(cached.columns, rename)) errors.push(`${where}: Ação Renomear, mas o campo ${rename.from} não existe no cache.`);
      continue;
    }
    const cachedColumn = cached?.columns?.find((item) => item.name === column);
    if (action === "Criar" && preexisting(cached)) errors.push(`${where}: Ação Criar, mas a tabela ${table} já está aplicada no cache; use Adicionar ou Alterar.`);
    if (action === "Adicionar" && preexisting(cachedColumn)) errors.push(`${where}: Ação Adicionar, mas o campo já está aplicado no cache; use Alterar.`);
    if (["Adicionar", "Alterar", "Remover"].includes(action) && !cached) errors.push(`${where}: Ação ${action}, mas a tabela ${table} não existe no cache; use Criar ou rode \`specsfy database sync\`.`);
    if (["Alterar", "Remover"].includes(action) && cached && !cachedColumn) errors.push(`${where}: Ação ${action}, mas o campo não existe no cache; use Adicionar.`);
  }
  for (const row of indexes?.rows ?? []) {
    const [table, name, columns, kind, action] = row;
    const where = `${prefix}: índice ${table}.${name}`;
    if (!DB_INDEX_KINDS.has(plain(kind))) errors.push(`${where}: Tipo "${kind ?? ""}" inválido; use índice, único ou primária.`);
    if (!DB_ACTIONS.includes(action)) errors.push(`${where}: Ação "${action ?? ""}" inválida; use ${DB_ACTIONS.join(", ")}.`);
    if (!(columns ?? "").split(/,\s*/u).every((value) => DB_NAME.test(value.trim()))) errors.push(`${where}: Colunas devem ser nomes separados por vírgula.`);
    const rename = renameParts(name);
    if (rename && action !== "Renomear") errors.push(`${where}: a seta antigo → novo só cabe na Ação Renomear.`);
    if (!rename && action === "Renomear") warnings.push(`${where}: Renomear sem o nome antigo; escreva o Índice como antigo → novo.`);
    if (!rename || action !== "Renomear" || !cache) continue;
    const cached = cacheTables.get(table);
    if (!cached) errors.push(`${where}: Ação Renomear, mas a tabela ${table} não existe no cache; rode \`specsfy database sync\`.`);
    else if (!findRenamed(cached.indexes, rename)) errors.push(`${where}: Ação Renomear, mas o índice ${rename.from} não existe no cache.`);
  }
  return errors;
}

/**
 * Confere a linha opcional `Agendamento`, escrita pelo binário a partir de
 * `.specsfy/schedule.json`. Spec sem a linha é válida; formato fora do
 * contrato gera aviso, porque `specsfy schedule sync` lê edições à mão.
 */
const SCHEDULE_ROW = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?: [+-]\d{2}:\d{2})? · (?:Especificar|Validar|Planejar tarefas|Implementar|Tirar dúvidas)(?: · (?:Agendado|Rodando|Concluído|Falhou|Perdido|Cancelado))?$/u;
function scheduleWarnings(body) {
  const value = field(body, "Agendamento");
  if (!value || value === "Sem agendamento" || SCHEDULE_ROW.test(value)) return [];
  return ["Agendamento fora do formato `AAAA-MM-DD HH:MM ±HH:MM · <ação> · <status>`; agende, mude ou cancele com `specsfy schedule add|update|cancel` (tools `schedule_add|schedule_update|schedule_cancel`)."];
}

if (!input || !existsSync(input)) {
  console.error(`ERRO: Arquivo não encontrado: ${input ?? ""}`);
  process.exitCode = 1;
} else {
  const path = resolve(input);
  const body = await readFile(path, "utf8");
  const errors = [];
  const warnings = [];
  const status = field(body, "Status");
  const slug = field(body, "Slug");
  const gates = { definition: field(body, "Definition Gate"), plan: field(body, "Plan Gate"), delivery: field(body, "Delivery Gate") };
  if (field(body, "Formato") !== "Specsfy/2.0") errors.push("O cabeçalho tabular deve declarar Formato como Specsfy/2.0.");
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.push("Slug deve ser kebab-case na linha Slug do cabeçalho.");
  if (!['Draft', 'Defined', 'Planned', 'Implementing', 'Reviewing', 'Complete'].includes(status)) errors.push("Status deve ser Draft, Defined, Planned, Implementing, Reviewing ou Complete.");
  if (!draft && gates.definition !== "Passed") errors.push("Definition Gate precisa estar Passed para validação estrita.");
  else if (!draft && status === "Draft") errors.push("Status Draft: com o Definition Gate em Passed, a spec precisa sair de Draft para a validação estrita. Rode `specsfy specs transition <spec> defined` (ou a tool `spec_transition`).");
  for (const name of ["definition", "plan"]) if (!['Pending', 'Failed', 'Passed'].includes(gates[name])) errors.push(`${name} Gate inválido.`);
  if (!['Pending', 'In Progress', 'Failed', 'Passed'].includes(gates.delivery)) errors.push("Delivery Gate inválido.");
  for (const title of sections) if (!new RegExp(`^###\\s+(?:\\d+\\.\\s+)?${escape(title)}\\s*$`, "im").test(body) && !(title === "Dependências, riscos e suposições" && /^###\s+(?:16\.\s+)?Dependências, falhas possíveis e suposições\s*$/imu.test(body))) errors.push(`Heading obrigatório ausente: ${title}.`);
  const tasks = parseGateTasks(body);
  const declarations = parseSpecIds(body, tasks);
  const ids = Object.fromEntries(["US", "FR", "NFR", "AC", "DEC"].map((kind) =>
    [kind, [...declarations.keys()].filter(id => id.startsWith(`${kind}-`))]));
  for (const kind of ["US", "FR", "NFR", "AC"]) if (!ids[kind].length) errors.push(`Nenhuma definição ${kind}-NNN encontrada.`);
  errors.push(...minimumBddErrors(body, declarations, ids));
  if (status === "Complete" && tasks.some(task => !task.complete)) errors.push("Status Complete não permite tarefas abertas na seção 14.");
  if ((/(?<![\p{L}\p{N}_])(?:TODO|TBD|FIXME)(?![\p{L}\p{N}_])/u.test(body) || /\[NEEDS CLARIFICATION/i.test(body)) && !(status === "Draft" && draft)) errors.push("Marcadores não resolvidos.");
  errors.push(...interfaceErrors(body, status, tasks));
  warnings.push(...scheduleWarnings(body));
  const root = projectRoot(path);
  errors.push(...databaseBlockErrors(body, { cache: readDatabaseCache(root), root, spec: slug?.match(/^\d{4}/u)?.[0] ?? null, allowPending: status === "Draft" && draft, warnings }));
  const result = { path, format: field(body, "Formato"), slug, status, gates, counts: Object.fromEntries(Object.entries(ids).map(([key, value]) => [key, value.length])), errors, warnings };
  if (asJson) console.log(JSON.stringify(result, null, 2));
  else { console.log(`Spec: ${path}`); errors.forEach((error) => console.log(`ERRO: ${error}`)); warnings.forEach((warning) => console.log(`AVISO: ${warning}`)); console.log(errors.length ? "RESULTADO: NOT READY" : status === "Draft" ? "RESULTADO: VALID DRAFT" : "RESULTADO: READY"); }
  process.exitCode = errors.length ? 1 : 0;
}
