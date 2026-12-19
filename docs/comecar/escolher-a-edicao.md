# Escolher a edição

O mesmo executável, `setupvibe`, tem sete edições, uma por tipo de máquina. A edição é o primeiro argumento da linha de comando e define os commands, o catálogo de itens, as telas da TUI e as tools do MCP. Use esta página para escolher a edição da sua máquina. A gramática e a ordem em que o binário resolve a edição estão na [documentação principal](../README.md#como-a-edição-é-escolhida).

## Qual edição usar

| Sua máquina | Edição | Por quê |
| --- | --- | --- |
| VPS ou máquina sem tela com Debian ou Ubuntu | `remote` | Prepara a conta de trabalho, o SSH, o Tailscale, o shell e o stack de desenvolvimento por SSH. |
| Debian dentro do WSL 2 ou de uma VM do QEMU | `remote`, dentro do convidado | O convidado é um Debian sem tela. O host prepara o convidado e chama a Remote lá dentro. |
| Mac com macOS 12 ou mais recente | `macos` | Prepara a conta da sessão com Command Line Tools, Git, Zsh, mise, Starship e Homebrew, e instala o catálogo do Mac. |
| PC com Windows 11, para usar o próprio Windows | `windows` | Instala o kit nativo: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript e Tailscale, além das CLIs da Promovaweb. |
| PC com Windows 11, para ter um Debian no WSL 2 | `wsl` | Habilita o WSL 2, cria ou adota o Debian e prepara a Remote dentro dele. |
| Estação com Omarchy | `omarchy` | Complementa o Omarchy sem trocar shell, prompt, Tmux ou Docker, e administra o pack da Promovaweb e VMs Debian no QEMU. |
| PC com Linux e interface gráfica: Debian, Ubuntu, LMDE, Linux Mint, Zorin, família Arch ou Universal Blue | `linux` | Prepara a máquina de desenvolvimento com o catálogo completo, o shell, as contas Linux, a migração do SetupVibe 1 e o módulo de segurança. |
| Servidor de aplicações ou nó do Docker Swarm com Ubuntu ou Debian | `server` | Inclui o módulo de segurança (firewall, fail2ban, SSH só com chave) e o Docker Swarm. |

A Remote, a Omarchy, a Linux e a Server rodam em Linux. O que separa a `linux` é a interface gráfica: sem sessão gráfica, Debian e Ubuntu usam a `remote` e os outros Linux usam a `server`.

No Windows, `windows` e `wsl` usam o mesmo executável e convivem no mesmo host. Use `windows` para o Windows e `wsl` para as distros. O stack Linux da distro é preparado pela `remote`, dentro dela.

## As sete edições

### Remote

- **Sistema:** Debian 12 ou mais recente e Ubuntu 24.04 ou mais recente, x64 e arm64, sem sessão gráfica, inclusive Debian convidado no WSL 2 e no QEMU.
- **O que faz:** `init` cria ou adota a conta de trabalho, configura sudo, a chave SSH, o Tailscale, o Zsh, o mise e o Starship. Depois você escolhe os runtimes e as ferramentas do catálogo, publica serviços na tailnet com `tailscale serve` e administra contas Linux.
- **O que recusa:** sistemas que não sejam Debian ou Ubuntu, versões abaixo das mínimas e o `init` numa máquina com sessão gráfica, com 11 (`UNSUPPORTED_SYSTEM`). Fora do `init`, recusa root com 12 (`ROOT`). O catálogo não tem itens gráficos nem o módulo de segurança da Server.
- **Use no lugar:** `server` para servidor de produção ou Swarm, `omarchy` no Omarchy, `linux` num PC com Linux e interface gráfica.
- [Guia](../edicoes/remote/README.md) · [Referência](../../remote/docs/README.md)

### macOS

- **Sistema:** macOS 12 ou mais recente, Intel e Apple Silicon.
- **O que faz:** `init` prepara a conta da sessão: Command Line Tools, Git, Zsh, o mise em `~/.local/bin/mise`, Starship, os blocos do SetupVibe em `.zshenv` e `.zshrc`, Homebrew e o Tailscale. As operações que pedem sudo só rodam com `--allow-elevation`. Depois você instala os itens do catálogo do Mac, com perfis `essencial` e `remoto`, e gerencia chaves SSH de saída.
- **O que recusa:** qualquer sistema que não seja macOS e versões abaixo da 12, com 11. Recusa root com 12.
- **Use no lugar:** `remote` para preparar um servidor Linux a partir do Mac, executada no servidor.
- [Guia](../edicoes/macos/README.md) · [Referência](../../platforms/macos/docs/README.md)

### Windows

- **Sistema:** Windows 11 cliente x64, build 22621 ou mais recente.
- **O que faz:** instala ou adota o kit nativo (PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript e Tailscale) e as CLIs públicas da Promovaweb com versão para Windows. Cria chaves Ed25519 e autoriza a chave num servidor com `ssh copy-id`. A TUI tem a tela de distros do WSL.
- **O que recusa:** Windows Server, Windows 32 bits, Windows on ARM e builds anteriores à 22621, com 11. `update` e `remove` ainda não existem para o catálogo do Windows e saem com 11, com a indicação do provedor de onde o item veio.
- **Use no lugar:** `wsl` para administrar distros, `remote` dentro da distro para o stack Linux.
- [Guia](../edicoes/windows/README.md) · [Referência](../../platforms/windows/docs/README.md)

### WSL

- **Sistema:** o mesmo host Windows da edição `windows`.
- **O que faz:** `init` habilita o WSL 2 e cria ou adota a distro Debian. `distro` lista, instala, inicia, para, exporta, importa e remove distros, e `distro provision` instala o binário do SetupVibe no Debian e executa `setupvibe remote init` para a conta indicada.
- **O que recusa:** sistemas fora do Windows cliente x64, com 11. Os commands do stack Linux (`auto`, `install`, `update`, `remove`, `skill`, `shell` e `user`) saem com 2 (`USAGE`) e indicam `setupvibe remote <command>` dentro da distro.
- **Use no lugar:** `remote`, dentro da distro, para instalar runtimes e ferramentas.
- [Guia](../edicoes/wsl/README.md) · [Referência](../../platforms/wsl/docs/README.md)

### Omarchy

- **Sistema:** Omarchy sobre Arch Linux x64, reconhecido por `/usr/share/omarchy`.
- **O que faz:** adiciona os itens que faltam por `omarchy pkg add` e pelo mise numa pasta isolada do SetupVibe (`~/.setupvibe/omarchy/mise`), grava um bloco próprio em `~/.bashrc`, administra o pack visual da Promovaweb (`pack`) e cria VMs Debian no QEMU com KVM (`qemu`), com a Remote preparada dentro da VM.
- **O que recusa:** Arch sem o marcador do Omarchy e CPUs que não sejam x64, com 11. Recusa root com 12. Não troca o shell, o prompt, o Tmux, o Docker nem a configuração do mise que pertencem ao Omarchy.
- **Use no lugar:** `remote` dentro de uma VM Debian criada com `qemu`.
- [Guia](../edicoes/omarchy/README.md) · [Referência](../../omarchy/docs/README.md)

### Linux

- **Sistema:** Linux com interface gráfica: Ubuntu 24.04+ e Debian 12+, x64 e arm64; LMDE 6+, Linux Mint 22+, Zorin 18+, a família Arch (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda, com pacman) e as imagens Universal Blue (Bluefin, Aurora, Bazzite, com Homebrew), x64.
- **O que faz:** `init` instala as dependências de compilação e o mise. Depois você instala o catálogo completo de desenvolvimento, inclusive os itens gráficos, com perfis como `essencial` e `remoto`, aplica o shell, administra contas Linux, migra uma máquina do SetupVibe 1 e aplica o módulo de segurança.
- **O que recusa:** macOS e Windows, com 11, indicando `macos` ou `windows`; a Omarchy, com 11, indicando `omarchy`; o WSL, com 11, indicando `remote` dentro da distro; outros Linux e versões fora da lista acima, com 11. Recusa root com 12.
- **Use no lugar:** `remote` numa máquina sem tela com Debian ou Ubuntu, `server` num servidor de aplicações.
- [Guia](../edicoes/linux/README.md) · [Referência](../../linux/docs/README.md)

### Server

- **Sistema:** Ubuntu 24.04+ e Debian 12+, x64 e arm64.
- **O que faz:** prepara um servidor de aplicações, com o módulo de segurança (`security apply`) e o Docker Swarm (`auto --manager`, `auto --join`, `swarm token`). Pode começar como root e continuar na conta de trabalho criada por `auto --user`.
- **O que recusa:** sistemas que não sejam Ubuntu 24.04+ ou Debian 12+, com 11. É a única edição em que todos os commands aceitam root; nas outras, fora do Windows, root sai com 12, exceto no `remote init`.
- **Use no lugar:** `remote` para uma máquina de desenvolvimento por SSH.
- [Guia](../edicoes/server/README.md) · [Referência](../../server/docs/README.md)

## Trocar de edição

`setupvibe edition` mostra a edição salva para a sua conta. `edition set` mostra em stderr o que muda antes de gravar e recusa uma edição incompatível com o sistema, com 11. A troca não migra nada: os itens instalados e as configurações do sistema ficam como estão.

```bash
setupvibe edition          # mostra a edição salva
setupvibe edition --json   # data.edition
setupvibe edition set linux
```

Para quem vem do SetupVibe 1, o caminho está no tópico `migration.md` da referência de cada edição.

Voltar para [Começar](README.md) ou para a [documentação principal](../README.md).
