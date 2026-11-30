/** Planejamento, recibos e recuperação de alterações no pack do Omarchy. */
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { AppError, classifyFsError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { digest } from "../../shared/state/checksum.ts";
import { codigoFs, gravar, ler, lerLink, limparPastaDoArquivo, noHome, pastaDoArquivoExiste, type Arquivo } from "./arquivos.ts";
import { arquivosPack, componentes, conteudoDo, packOmarchy, pluginId, temaId, type ArquivoPack } from "./manifest.ts";

export type AcaoPack = "install" | "update" | "remove";
export type OpcoesPack = {
  home: string;
  componentes?: readonly string[];
  dryRun?: boolean;
  backupExisting?: boolean;
  disponivel?: (binario: string) => boolean;
};

const limite = 1024 * 1024;
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const marca = z.object({ sha256: hash, modo: z.int().min(0).max(0o777) });
const recibo = z.object({
  schema: z.literal(1), pack: z.literal("promovaweb"), id: z.string(), destino: z.string(),
  original: marca.extend({ base64: z.string() }).nullable(),
  instalado: marca.nullable(),
  pastaCriada: z.boolean().optional(),
  // Presente somente entre a persistência do plano e a conferência do destino.
  pendente: marca.nullable().optional(),
}).strict();
type Recibo = z.infer<typeof recibo>;
type Marca = z.infer<typeof marca> | null;

function assinatura(arquivo: Arquivo | null): Marca {
  return arquivo && { sha256: digest(arquivo.bytes), modo: arquivo.modo };
}

function iguais(a: Marca, b: Marca) {
  return a?.sha256 === b?.sha256 && a?.modo === b?.modo;
}

function localRecibo(item: ArquivoPack) {
  return `.setupvibe/omarchy/packs/promovaweb/${item.id}.json`;
}

function salvar(fd: number, item: ArquivoPack, registro: Recibo) {
  const manter = registro.instalado || registro.pendente !== undefined;
  if (!manter && registro.pastaCriada && item.pastaExclusiva) limparPastaDoArquivo(fd, item.destino);
  gravar(fd, localRecibo(item), manter ? { bytes: Buffer.from(JSON.stringify(registro)), modo: 0o600 } : null);
}

function lerRecibo(fd: number, item: ArquivoPack): Recibo | undefined {
  const arquivo = ler(fd, localRecibo(item), limite * 2);
  if (!arquivo) return;
  try {
    const r = recibo.parse(JSON.parse(arquivo.bytes.toString("utf8")));
    if (r.id !== item.id || r.destino !== item.destino || arquivo.modo !== 0o600) throw Error();
    if (!r.instalado && !r.pendente) throw Error();
    if (r.original) {
      const bytes = Buffer.from(r.original.base64, "base64");
      if (bytes.length > limite || bytes.toString("base64") !== r.original.base64 || digest(bytes) !== r.original.sha256) throw Error();
    }
    return r;
  } catch {
    throw error.config(`Confira o conteúdo, a versão e as permissões do recibo ${localRecibo(item)}.`);
  }
}

const bloqueios = ["colisão", "divergente", "dependência ausente", "em uso"] as const;
type Etapa = typeof bloqueios[number] | "criar" | "substituir com backup" | "atualizar" | "restaurar" | "excluir" | "já instalado" | "arquivo externo idêntico" | "fora da seleção instalada";

function etapaPara(acao: AcaoPack, reg: Recibo, atual: Marca, desejada: Marca, backup: boolean): Etapa {
  if (reg.instalado) {
    if (!iguais(atual, reg.instalado)) return "divergente";
    if (acao === "remove") return reg.original ? "restaurar" : "excluir";
    return iguais(atual, desejada) ? "já instalado" : "atualizar";
  }
  if (acao !== "install") return "fora da seleção instalada";
  if (!atual) return "criar";
  if (iguais(atual, desejada)) return "arquivo externo idêntico";
  return backup ? "substituir com backup" : "colisão";
}

/** Lê as escolhas persistidas pelo Omarchy. O pack nunca ativa nem desativa componentes. */
function emUso(fd: number, item: ArquivoPack, home: string) {
  const estado = ".local/state/omarchy/current";
  if (item.componente === "tema") {
    return ler(fd, estado + "/theme.name", 1024)?.bytes.toString().trim() === temaId;
  }
  if (item.componente === "wallpaper") {
    const caminho = estado + "/background";
    const selecionado = lerLink(fd, caminho);
    const fundo = componentes.find(c => c.id === "wallpaper")!.destino;
    return Boolean(selecionado && resolve(home, dirname(caminho), selecionado) === resolve(home, fundo));
  }
  if (item.componente === "plugin") {
    const arquivo = ler(fd, ".config/omarchy/shell.json", limite);
    if (!arquivo) return false;
    // Procura o ID nas entradas do layout e da lista de plugins, inclusive layouts por monitor.
    const contem = (valor: unknown): boolean => {
      if (valor === pluginId) return true;
      return Boolean(valor && typeof valor === "object" && Object.values(valor).some(contem));
    };
    const config = JSON.parse(arquivo.bytes.toString("utf8"));
    return contem(config.bar) || contem(config.plugins);
  }
  return false;
}

function inspecionar(fd: number, acao: AcaoPack, item: ArquivoPack, opcoes: OpcoesPack) {
  const existente = ler(fd, item.destino, limite);
  const atual = assinatura(existente);
  const reg: Recibo = lerRecibo(fd, item) ?? {
    schema: 1, pack: "promovaweb", id: item.id, destino: item.destino, instalado: null, original: null,
  };
  const recuperar = reg.pendente !== undefined;
  if (recuperar) {
    // Após uma interrupção, o rename deixou o conteúdo antigo ou o novo inteiro.
    if (iguais(atual, reg.pendente ?? reg.original)) reg.instalado = reg.pendente ?? null;
    else if (!iguais(atual, reg.instalado ?? reg.original)) throw error.config(`Arquivo divergente durante recuperação: ${item.destino}`);
    delete reg.pendente;
  }
  const desejada = { sha256: item.sha256, modo: 0o644 };
  let etapa = etapaPara(acao, reg, atual, desejada, opcoes.backupExisting === true);
  const disponivel = (opcoes.disponivel ?? (bin => Boolean(Bun.which(bin))))(item.dependencia);
  const aplica = ["criar", "substituir com backup", "atualizar"].includes(etapa);
  if (aplica && !disponivel) etapa = "dependência ausente";
  if ((aplica || etapa === "excluir" || etapa === "restaurar") && emUso(fd, item, opcoes.home)) etapa = "em uso";
  const bloqueado = bloqueios.some(valor => valor === etapa);
  const passo = {
    id: item.componente, arquivo: item.id, destino: item.destino, dependencia: item.dependencia, disponivel, etapa, bloqueado, recuperar,
    local: atual, instalado: reg.instalado, distribuido: desejada, recibo: localRecibo(item),
  };
  return { passo, existente, atual, reg, desejada, item, aplica };
}

function executarPasso(fd: number, leitura: ReturnType<typeof inspecionar>) {
  const { passo, existente, atual, reg, desejada, item, aplica } = leitura;
  if (passo.recuperar) salvar(fd, item, reg);
  if (!aplica && passo.etapa !== "restaurar" && passo.etapa !== "excluir") return;
  if (!iguais(assinatura(ler(fd, item.destino, limite)), atual)) throw error.config(`Arquivo alterado após o plano: ${item.destino}`);
  if (!reg.instalado) {
    if (item.pastaExclusiva && !pastaDoArquivoExiste(fd, item.destino)) reg.pastaCriada = true;
    reg.original = existente && { ...atual!, base64: existente.bytes.toString("base64") };
  }
  let novo: Arquivo | null = null;
  if (aplica) novo = { bytes: Buffer.from(conteudoDo(item)), modo: desejada.modo };
  else if (reg.original) novo = { bytes: Buffer.from(reg.original.base64, "base64"), modo: reg.original.modo };
  reg.pendente = aplica ? desejada : null;
  salvar(fd, item, reg);
  gravar(fd, item.destino, novo);
  if (!iguais(assinatura(ler(fd, item.destino, limite)), reg.pendente ?? reg.original)) {
    throw error.config(`A conferência falhou em ${item.destino}. O recibo contém o backup.`);
  }
  reg.instalado = reg.pendente;
  delete reg.pendente;
  salvar(fd, item, reg);
}

/** Compartilhado pela CLI, TUI e MCP. O chamador fornece o home do usuário alvo e verifica a edição. */
export function operarPackOmarchy(acao: AcaoPack, opcoes: OpcoesPack) {
  if (!["install", "update", "remove"].includes(acao)) throw error.usage("Ação de pack desconhecida.");
  const ids = opcoes.componentes;
  if (ids && (!ids.length || ids.some(id => !componentes.some(item => item.id === id)))) {
    throw error.usage("Componentes disponíveis: " + componentes.map(c => c.id).join(", "));
  }
  const itens = arquivosPack.filter(item => !ids || ids.includes(item.componente));
  try {
    return noHome(opcoes.home, !opcoes.dryRun, fd => {
      const leituras = itens.map(item => inspecionar(fd, acao, item, opcoes));
      const passos = leituras.map(l => l.passo);
      const bloqueado = passos.some(p => p.bloqueado);
      if (!bloqueado && !opcoes.dryRun) {
        // Na remoção, retirar primeiro o manifesto do plugin e por último a licença do wallpaper.
        for (const leitura of acao === "remove" ? leituras.toReversed() : leituras) executarPasso(fd, leitura);
      }
      return { pack: packOmarchy.id, versao: packOmarchy.versao, acao, home: opcoes.home,
        dryRun: opcoes.dryRun === true, bloqueado, passos };
    });
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (["ENOTDIR", "ELOOP"].includes(codigoFs(e) ?? "")) throw error.config("Um componente do caminho é um link ou não é um diretório.");
    throw classifyFsError(e, ExitCode.CONFIG, "Acesso aos arquivos do pack Omarchy");
  }
}
