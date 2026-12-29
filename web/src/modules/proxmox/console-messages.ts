/**
 * Texts of the console of a guest and of the shell of a node (spec 0098), in
 * Portuguese and English. As the ones of the cloud-init, they are added when
 * the Proxmox page is loaded, to stay out of the first load.
 */
const pt = {
  "pve.co.title": "Console",
  "pve.co.open": "Abrir console",
  "pve.co.openName": "Abrir console (abre em outra aba)",
  "pve.co.kind.container": "Console do container",
  "pve.co.kind.graphical": "Console gráfico da VM",
  "pve.co.kind.serial": "Console de texto pela porta serial e console gráfico",
  "pve.co.login": "O link abre a interface do Proxmox, que pede o login dela.",
  "pve.co.loginSerial": "O link abre o console gráfico na interface do Proxmox, que pede o login dela.",
  "pve.co.loginContainer": "O console pede o login do container. Se ele foi criado sem login por console, entre pelo nó com pct enter {vmid}.",
  "pve.co.command": "Este comando abre o console de texto no terminal.",
  "pve.co.commandOf": "Comando do console de {name}",
  "pve.co.stopped": "O console só abre com a máquina ligada.",
  "pve.co.template": "Um modelo não liga, por isso o console dele não abre. Clone-o para ter uma máquina.",
  "pve.co.noSerial": "O console de texto pede uma porta serial, que esta VM não tem. Para criá-la, rode este comando no nó {node}, desligue a VM e ligue de novo. O sistema dela também precisa de console=ttyS0 nos parâmetros do kernel.",
  "pve.co.serialCommand": "Comando que cria a porta serial",
  "pve.co.noAddress": "A conexão local não tem endereço de rede, por isso não há link para a interface do Proxmox.",
  "pve.co.shell": "Abrir shell",
  "pve.co.shellName": "Abrir shell de {name} (abre em outra aba)",
  "pve.co.shellTerminal": "Pelo terminal",
  "pve.co.shellCommand": "Este comando abre o shell do nó no terminal.",
  "pve.co.shellCommandOf": "Comando do shell de {name}",
};

const en: Record<keyof typeof pt, string> = {
  "pve.co.title": "Console",
  "pve.co.open": "Open console",
  "pve.co.openName": "Open console (opens in another tab)",
  "pve.co.kind.container": "Console of the container",
  "pve.co.kind.graphical": "Graphical console of the VM",
  "pve.co.kind.serial": "Text console by the serial port and graphical console",
  "pve.co.login": "The link opens the interface of Proxmox, which asks for its own login.",
  "pve.co.loginSerial": "The link opens the graphical console in the interface of Proxmox, which asks for its own login.",
  "pve.co.loginContainer": "The console asks for the login of the container. If it was created without a console login, enter it from the node with pct enter {vmid}.",
  "pve.co.command": "This command opens the text console in the terminal.",
  "pve.co.commandOf": "Command of the console of {name}",
  "pve.co.stopped": "The console only opens while the machine is on.",
  "pve.co.template": "A template does not start, so its console does not open. Clone it to have a machine.",
  "pve.co.noSerial": "The text console needs a serial port, which this VM does not have. To create it, run this command on the node {node}, stop the VM and start it again. Its system also needs console=ttyS0 in the kernel parameters.",
  "pve.co.serialCommand": "Command that creates the serial port",
  "pve.co.noAddress": "The local connection has no network address, so there is no link to the interface of Proxmox.",
  "pve.co.shell": "Open shell",
  "pve.co.shellName": "Open shell of {name} (opens in another tab)",
  "pve.co.shellTerminal": "In the terminal",
  "pve.co.shellCommand": "This command opens the shell of the node in the terminal.",
  "pve.co.shellCommandOf": "Command of the shell of {name}",
};

export const consoleMessages = { "pt-BR": pt, en };
