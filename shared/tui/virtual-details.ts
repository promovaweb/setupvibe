/** Apresenta os dados reais do adaptador sem expor recibos e JSON bruto no painel. */
import type { Result } from "../core/cli/registry.ts";
import { label, type Provider } from "./virtual-actions.ts";

export const clean = (text: string) => Bun.stripANSI(text).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");
export const stateLabel = (state: string) => state === "running" ? label("● Ativa", "● Running") :
  state === "stopped" ? label("○ Parada", "○ Stopped") : clean(state);
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const unknown = () => label("Sem informação", "Unknown");
function valueText(value: unknown) {
  if (typeof value === "string" && value) return clean(value);
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? label("Sim", "Yes") : label("Não", "No");
  return unknown();
}

/** Resumo legível de estado, capacidade e mídia. A mensagem do executor cobre retornos especiais. */
export function resultText(provider: Provider, result: Result): string {
  const data = record(result.data);
  const pairs: Array<[string, unknown]> = [];
  if (result.code) return clean(typeof result.text === "string" ? result.text : result.text());
  if (Array.isArray(data.items)) {
    if (!data.items.length) return label("Nenhum item disponível.", "No items available.");
    return data.items.map(record).map((item) => [valueText(item.name), item.description,
      typeof item.bytes === "number" ? (item.bytes / 2 ** 20).toFixed(0) + " MiB" : undefined].filter(Boolean).join("  ")).map(clean).join("\n");
  }
  if (typeof data.state === "string") {
    pairs.push([label("Instância", "Instance"), data.name], [label("Estado", "State"), stateLabel(data.state)]);
    const remote = record(data.remote);
    if (provider === "wsl") {
      const os = typeof data.osRelease === "string" ? data.osRelease.match(/^PRETTY_NAME="?([^"\n]+)"?$/m)?.[1] : undefined;
      pairs.push(["Distro", os || data.distro], [label("Versão WSL", "WSL version"), data.version],
        [label("Usuário padrão", "Default user"), data.defaultUser ?? (typeof data.defaultUid === "number" ? "UID " + data.defaultUid : null)],
        ["Remote", data.remote], ["PID 1", data.init]);
    } else {
      const phases: Record<string, string> = {
        installer: label("Instalação por ISO", "ISO installation"), "disk-boot": label("Boot pelo disco", "Disk boot"),
        provisioned: label("Remote preparada", "Remote provisioned"), "disk-preserved": label("Disco preservado", "Disk preserved"),
      };
      pairs.push([label("Fase", "Phase"), phases[String(data.phase)] ?? data.phase],
        ["vCPUs", data.cpus], [label("Memória (MiB)", "Memory (MiB)"), data.memoryMiB],
        ["ISO", data.iso], [label("ISO inserida", "ISO attached"), data.attached],
        [label("Disco (GiB)", "Disk (GiB)"), data.diskGiB], [label("Arquivo de disco", "Disk file"), data.disk],
        ["PID", data.pid ?? "—"], ["SSH", data.port ? "127.0.0.1:" + data.port : null], ["Remote", remote.version]);
    }
  } else if ("kvm" in data) {
    pairs.push(["KVM", data.kvm ? label("● Disponível", "● Available") : label("! Verifique /dev/kvm e as permissões.", "! Check /dev/kvm and permissions.")],
      [label("Programas ausentes", "Missing tools"), Array.isArray(data.missing) ? data.missing.join(", ") || "—" : null],
      ["vCPUs", data.cpus], [label("Memória (MiB)", "Memory (MiB)"), data.memoryMiB], [label("Disco livre (GiB)", "Free disk (GiB)"), data.diskGiB]);
  } else if ("firmware" in data) {
    pairs.push([label("Virtualização", "Virtualization"), data.firmware], [label("Hipervisor", "Hypervisor"), data.hypervisor],
      [label("WSL instalado", "WSL installed"), data.installed], [label("WSL pronto", "WSL ready"), data.ready],
      [label("Reinício pendente", "Restart pending"), data.reboot], [label("Versão", "Version"), data.version], [label("Estado", "State"), data.status]);
  } else if (data.removed === true) {
    pairs.push([label("Instância removida", "Removed instance"), data.name]);
    if ("diskPreserved" in data) pairs.push([label("Disco preservado", "Disk preserved"), data.diskPreserved], [label("Disco", "Disk"), data.disk]);
  } else if (data.file || data.path) {
    pairs.push([label("Nome", "Name"), data.name], [label("Arquivo", "File"), data.file || data.path]);
    if (data.sha256) pairs.push(["SHA-256", data.sha256]);
  } else return clean(typeof result.text === "string" ? result.text : result.text());
  const width = Math.max(...pairs.map(([title]) => title.length));
  return pairs.map(([title, value]) => title.padEnd(width) + "  " + valueText(value)).join("\n");
}
