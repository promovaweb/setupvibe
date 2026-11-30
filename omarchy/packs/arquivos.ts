/** Acesso local ao pack no Linux. Descritores de diretório fixam os pais durante cada operação. */
import {
  closeSync, constants as F, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync,
  openSync, readFileSync, readlinkSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { dirname, isAbsolute, resolve } from "node:path";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";

const diretorio = F.O_RDONLY | F.O_DIRECTORY | F.O_NOFOLLOW;

export function codigoFs(causa: unknown) {
  return (causa as NodeJS.ErrnoException)?.code;
}

/** O flock pertence à descrição de arquivo aberta. O kernel o libera inclusive após SIGKILL. */
export function noHome<T>(home: string, exclusivo: boolean, executar: (fd: number) => T): T {
  if (!isAbsolute(home) || resolve(home) === "/" || realpathSync(home) !== resolve(home)) {
    throw error.config("O home precisa ser um diretório absoluto sem links simbólicos.");
  }
  const fd = openSync(home, diretorio);
  try {
    const lock = spawnSync("/usr/bin/flock", [exclusivo ? "-xn" : "-sn", "3"], {
      stdio: ["ignore", "ignore", "pipe", fd],
    });
    if (lock.status === 1) throw new AppError(ExitCode.LOCKED, "Outra operação está usando o pack neste home.");
    if (lock.status !== 0) throw error.config("Confira o utilitário /usr/bin/flock do util-linux.");
    return executar(fd);
  } finally {
    closeSync(fd);
  }
}

/** Abre um nível por vez, sem seguir links inclusive nos diretórios recém-criados. */
function noPai<T>(home: number, relativo: string, criar: boolean, operar: (path: string, pai: number) => T): T | undefined {
  const partes = relativo.split("/");
  if (partes.some(p => !p || p === "." || p === "..")) throw error.config("Caminho inválido no manifesto.");
  const folha = partes.pop()!;
  let atual = home;
  try {
    for (const parte of partes) {
      const caminho = `/proc/self/fd/${atual}/${parte}`;
      if (criar) {
        try { mkdirSync(caminho, { mode: 0o700 }); fsyncSync(atual); }
        catch (e) { if (codigoFs(e) !== "EEXIST") throw e; }
      }
      let filho: number;
      try { filho = openSync(caminho, diretorio); }
      catch (e) {
        if (!criar && codigoFs(e) === "ENOENT") return undefined;
        throw e;
      }
      if (atual !== home) closeSync(atual);
      atual = filho;
    }
    return operar(`/proc/self/fd/${atual}/${folha}`, atual);
  } finally {
    if (atual !== home) closeSync(atual);
  }
}

export type Arquivo = { bytes: Buffer; modo: number };

export function pastaDoArquivoExiste(home: number, arquivo: string) {
  return noPai(home, arquivo, false, () => true) === true;
}

/** Só remove a pasta que o recibo identifica como criada pelo pack, se ainda estiver vazia. */
export function limparPastaDoArquivo(home: number, arquivo: string) {
  noPai(home, dirname(arquivo), false, (pasta, pai) => {
    try { rmdirSync(pasta); fsyncSync(pai); }
    catch (e) { if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(codigoFs(e) ?? "")) throw e; }
  });
}

/** Consulta o link do fundo escolhido sem abrir o arquivo ao qual aponta. */
export function lerLink(home: number, arquivo: string) {
  return noPai(home, arquivo, false, caminho => {
    try { return readlinkSync(caminho); }
    catch (e) { if (!["ENOENT", "EINVAL"].includes(codigoFs(e) ?? "")) throw e; }
  });
}

/** Lê somente arquivo regular com um vínculo. O limite evita guardar backups desproporcionais. */
export function ler(home: number, relativo: string, limite: number): Arquivo | null {
  return noPai(home, relativo, false, caminho => {
    const info = lstatSync(caminho, { throwIfNoEntry: false });
    if (!info) return null;
    if (!info.isFile()) throw error.config(`Destino incompatível: ${relativo}`);
    const fd = openSync(caminho, F.O_RDONLY | F.O_NOFOLLOW | F.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1 || stat.size > limite || (stat.mode & 0o7000)) {
        throw error.config(`Tipo, tamanho ou permissões incompatíveis: ${relativo}`);
      }
      return { bytes: readFileSync(fd), modo: stat.mode & 0o777 };
    } finally {
      closeSync(fd);
    }
  }) ?? null;
}

/** Faz a troca na mesma pasta. A gravação de temporários e os backups começam privados. */
export function gravar(home: number, relativo: string, arquivo: Arquivo | null) {
  noPai(home, relativo, arquivo !== null, (caminho, pai) => {
    if (arquivo === null) {
      unlinkSync(caminho);
    } else {
      const temporario = `/proc/self/fd/${pai}/.setupvibe-${randomUUID()}.tmp`;
      const fd = openSync(temporario, "wx", 0o600);
      try {
        writeFileSync(fd, arquivo.bytes);
        fchmodSync(fd, arquivo.modo);
        fsyncSync(fd);
        renameSync(temporario, caminho);
      } finally {
        closeSync(fd);
        try { unlinkSync(temporario); } catch (e) { if (codigoFs(e) !== "ENOENT") throw e; }
      }
    }
    fsyncSync(pai);
  });
}
