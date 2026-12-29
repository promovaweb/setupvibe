# Máquinas

O módulo Máquinas guarda numa lista só as outras máquinas que você administra
por SSH a partir desta: VPS, servidores de casa, nós do Swarm, hosts do Ansible
e VMs do Proxmox. Com a lista, você confirma a identidade de cada uma, lê o
estado de todas de uma vez, cuida das chaves SSH e instala o Tailscale em
várias. Ele existe na Remote, na Server, na Linux e na Omarchy, pela CLI, pela
TUI, pela web e pelo MCP.

## O que fica guardado

A lista fica em `~/.setupvibe/service.db`: nome, endereço, usuário, porta, a
chave usada, etiquetas, de onde a máquina veio, os vínculos com os outros
módulos, a impressão digital confirmada e o último estado lido.

O SetupVibe não guarda senha. Nenhuma senha, chave privada ou frase de
proteção vai para o banco, para a web ou para o MCP. A confirmação da
identidade fica no seu `~/.ssh/known_hosts`, o mesmo arquivo do `ssh`.

## Adicionar e importar

Adicione à mão com o nome que você quiser:

```bash
setupvibe server machines add vps-1 --address 192.0.2.10 --user deploy --tag staycloud
```

Ou traga de onde as máquinas já estão. Toda importação mostra primeiro a
prévia, sem gravar nada; depois você escolhe com `--pick` ou `--all`.

| Origem | O que lê |
| --- | --- |
| `ssh-config` | os `Host` do seu `~/.ssh/config`, só leitura |
| `tailscale` | as máquinas da rede pela credencial; sem ela, os pares do cliente local, que podem vir incompletos |
| `swarm` | os nós do Docker Swarm, num manager |
| `ansible` | os hosts de um projeto e ambiente do Ansible (`--project` e `--environment`) |
| `proxmox` | as VMs e containers de uma conexão Proxmox (`--connection`); a que vem sem endereço aceita `--address <nome>=<ip>` |

```bash
setupvibe server machines import ssh-config
setupvibe server machines import ansible --project infra --environment prod --all --yes
```

A mesma máquina vinda de duas origens vira uma só quando tem o mesmo ID de nó
do Tailscale, o mesmo endereço e porta, ou um endereço igual a um endereço ou
nome MagicDNS da rede. Duas máquinas com a mesma identidade SSH e endereços
diferentes não são juntadas: a lista avisa, porque VMs clonadas podem ter a
mesma chave de host.

## Confirmar a identidade

Antes do primeiro uso, confirme a impressão digital da máquina:

```bash
setupvibe server machines trust vps-1 --dry-run
setupvibe server machines trust vps-1
```

O command lê as chaves de host que a máquina apresenta e mostra a impressão
digital (`SHA256:...`). Confira com quem administra a máquina, por outro canal,
e só então confirme. O que você confirma vai para o `known_hosts`. Em script,
passe a impressão digital esperada com `--fingerprint`.

Todo `ssh` do módulo usa `StrictHostKeyChecking=yes`. Se a identidade mudar, o
command para, e não há opção para ignorar. A troca pode ser uma reinstalação,
um endereço que agora aponta para outra máquina ou alguém no meio do caminho.
Confirme com quem administra a máquina. Se a troca é esperada, tire a linha
antiga e confirme de novo:

```bash
ssh-keygen -R 192.0.2.10
setupvibe server machines trust vps-1
```

## Senhas

- A senha do SSH só é digitada no prompt do próprio `ssh`, num terminal. Isso
  acontece ao instalar uma chave numa máquina que ainda só aceita senha. O
  SetupVibe não vê essa senha.
- A senha do sudo, quando a instalação do Tailscale precisa dela, só é pedida
  num campo oculto da CLI ou da TUI, num terminal, e fica na memória durante a
  execução. A web e o MCP recusam essa máquina e mostram o command da CLI.
- Depois de instalar uma chave, o login passa a ser por chave e a leitura de
  estado não pede senha.

## Chaves SSH

```bash
setupvibe server machines keys list
setupvibe server machines keys create deploy
setupvibe server machines keys install vps-1 --key ~/.ssh/deploy.pub
setupvibe server machines keys remove vps-1 --key ~/.ssh/antiga.pub --confirm-name vps-1
```

`keys create` roda o `ssh-keygen` num terminal e nunca sobrescreve um arquivo.
`keys install` acrescenta a chave pública ao `authorized_keys` da máquina e
testa o login com ela. `keys remove` só tira uma chave depois de conferir, com
um login real, que outra chave sua ainda entra; a última chave fica.

## Estado

```bash
setupvibe server machines status --all
```

O command manda um script fixo, só de leitura e sem sudo, para cada máquina,
oito de cada vez, com 15 segundos para cada uma. Ele traz sistema, tempo
ligada, CPU, memória, disco, atualizações, Docker, Swarm e Tailscale, e guarda
o resumo como último estado. Máquina que não respondeu, que não tem a
identidade confirmada ou que só aceita senha fica de fora, com o próximo passo,
e o command sai com `PARTIAL` (10).

## Tailscale em várias máquinas

```bash
setupvibe server machines tailscale install --tag staycloud --dry-run
setupvibe server machines tailscale install --tag staycloud --yes
setupvibe server machines tailscale use-address vps-1 --dry-run
```

A instalação vale para Debian e Ubuntu, usa o repositório oficial do Tailscale
e coloca cada máquina na rede com uma chave de uso único, com `tag:setupvibe`,
que vence em 1 hora e chega só pelo stdin da sessão SSH. A credencial fica
nesta máquina (veja [Credencial do Tailscale](tailscale-credencial.md)).
Depois, `use-address` passa a máquina para o endereço da rede Tailscale
(`100.64.0.x`), conferindo antes que a identidade SSH é a mesma.

## O que o módulo não faz

- Não fecha porta, não muda firewall e não desliga o SSH público. Depois de
  passar a usar o endereço da rede Tailscale, isso fica com você.
- Tirar uma máquina da lista (`machines remove`) não muda nada no servidor, nem
  no `known_hosts`. Para tirar a sua chave de lá, rode `machines keys remove`
  antes.
- Command livre não passa pela web, pela API nem pelo MCP: ele fica para a
  CLI e a TUI, num terminal. Hoje o módulo não roda command livre; use `ssh`
  no terminal. Onde a web não faz uma ação, ela mostra o command da CLI com o
  botão de copiar.
- O MCP só lê a lista, lê o estado agora e instala o Tailscale com
  confirmação. Adicionar, importar, confirmar identidade, cuidar de chaves e
  trocar o endereço ficam com uma pessoa.

## Onde está cada parte

Os 17 commands `machines` estão no manual de cada edição:
[Remote](../../remote/docs/cli.md), [Server](../../server/docs/cli.md),
[Linux](../../linux/docs/cli.md) e [Omarchy](../../omarchy/docs/cli.md). As
tools `machines` e `machines_action` estão no `mcp.md`, a tela Máquinas
(`--tab machines`) no `tui.md` e a página `/machines` da web no
[guia do serviço web](../user/12-servico-web-api-e-mcp.md).

Voltar para os [conceitos](README.md).
