/** Traduz as escolhas da TUI em argumentos do executor de WSL e QEMU. */
import { tuiLanguage } from "./i18n.ts";

export type Provider = "wsl" | "qemu";
export const label = (pt: string, en: string) => tuiLanguage() === "en" ? en : pt;

interface Field {
  key: string;
  title: string;
  initial?: string;
  optional?: boolean;
}

export interface VirtualAction {
  title: string;
  path: string[];
  args?: string[];
  options?: Record<string, boolean | string>;
  fields?: Field[];
  warning?: string;
  interactive?: boolean;
  readOnly?: boolean;
}

/** O alvo faz parte da ação desde a prévia, inclusive depois de filtrar a lista. */
export function virtualActions(provider: Provider, name?: string): VirtualAction[] {
  const wsl = provider === "wsl";
  const group = wsl ? "distro" : "vm";
  const instance = { key: "arg", title: label("Nome da instância", "Instance name") };
  const file = { key: "arg", title: label("Caminho do arquivo", "Archive path") };
  const user = { key: "user", title: label("Usuário do Debian", "Debian user") };
  const target = (title: string, verb: string, extra?: Partial<VirtualAction>): VirtualAction =>
    ({ title, path: [group, verb], args: [name!], ...extra });
  const actions: VirtualAction[] = [];
  if (name) {
    actions.push(target(label("Iniciar", "Start"), "start"), target(label("Parar", "Stop"), "stop"),
      target(wsl ? "Shell" : "Console", wsl ? "shell" : "console", { interactive: true }),
      target(label("Preparar a Remote", "Provision Remote"), "provision", { fields: wsl ? [user] : [user,
        { key: "host-key", title: label("Chave pública do host conferida no console (vazio usa a salva)", "Host public key verified in the console (blank uses saved key)"), optional: true },
        { key: "identity", title: label("Arquivo de identidade SSH (opcional)", "SSH identity file (optional)"), optional: true }] }));
    if (wsl) actions.push(target(label("Exportar distro", "Export distro"), "export", { fields: [file] }));
    else actions.push(target(label("Ejetar ISO", "Eject ISO"), "eject"));
    actions.push(target(label("Remover instância", "Remove instance"), "remove", {
      options: { confirm: name },
      warning: wsl
        ? label("A remoção apaga todos os dados da distro. Para guardar uma cópia, cancele e escolha Exportar distro.", "Removal erases all distro data. To keep a copy, cancel and choose Export distro.")
        : label("A definição da VM será removida. O disco ficará no host.", "The VM definition will be removed. Its disk will stay on the host."),
    }));
    if (!wsl) actions.push(target(label("Remover VM e disco", "Remove VM and disk"), "remove", {
      options: { confirm: name, "delete-disk": true },
      warning: label("A remoção apaga a definição e o disco persistente desta VM.", "Removal erases this VM definition and its persistent disk."),
    }));
  }
  actions.push({ title: label("Diagnosticar host", "Check host"), path: ["doctor"], readOnly: true },
    { title: label("Preparar host", "Prepare host"), path: ["init"],
      warning: wsl ? label("Define WSL 2 como padrão e instala ou adota o Debian.", "Sets WSL 2 as default and installs or adopts Debian.")
        : label("Instala os pacotes de virtualização necessários e verifica o acesso a KVM.", "Installs required virtualization packages and checks KVM access.") });
  if (wsl) actions.push(
    { title: label("Listar imagens", "List images"), path: ["distro", "list"], options: { available: true }, readOnly: true },
    { title: label("Instalar ou adotar Debian", "Install or adopt Debian"), path: ["distro", "install"], fields: [{ ...instance, initial: name || "Debian" }] },
    { title: label("Importar distro", "Import distro"), path: ["distro", "import"], fields: [instance, file, { key: "dir", title: label("Pasta de destino", "Destination directory") }] },
  );
  else actions.push(
    { title: label("Listar ISOs", "List ISOs"), path: ["iso", "list"], readOnly: true },
    { title: label("Obter ISO Debian", "Fetch Debian ISO"), path: ["iso", "fetch"], args: ["debian"] },
    { title: label("Criar VM", "Create VM"), path: ["vm", "create"], fields: [instance,
      { key: "iso", title: label("ID da ISO", "ISO ID"), initial: "debian" }, { key: "cpus", title: "vCPUs", initial: "2" },
      { key: "memory", title: label("Memória", "Memory"), initial: "4G" },
      { key: "disk", title: label("Tamanho do disco", "Disk size"), initial: "30G" }] },
  );
  return actions;
}

/** Separa argumentos posicionais de opções sem passar os valores por um shell. */
export function virtualRequest(action: VirtualAction, values: string[]) {
  const args = [...(action.args ?? [])];
  const options = { ...action.options };
  action.fields?.forEach((field, i) => {
    const value = values[i] ?? field.initial ?? "";
    if (field.key === "arg") args.push(value);
    else if (value || !field.optional) options[field.key] = value;
  });
  return { path: action.path, args, options };
}

export function preview(provider: Provider, action: VirtualAction, values: string[]): string {
  const { path, args, options } = virtualRequest(action, values);
  const argv = ["setupvibe", ...(provider === "wsl" ? ["wsl"] : ["omarchy", "qemu"]), ...path, ...args];
  for (const [key, value] of Object.entries(options)) {
    argv.push("--" + key);
    if (typeof value === "string") argv.push(value);
  }
  return argv.map((v) => /^[a-zA-Z0-9._/-]+$/.test(v) ? v : JSON.stringify(v)).join(" ");
}
