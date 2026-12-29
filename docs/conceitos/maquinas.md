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

Na web (`/machines/new`) e na TUI (`n`), o formulário começa com o campo
**Colar comando ou endereço**. Ele entende `ssh usuario@endereco -p porta -i chave`
(e `-l usuario`), `usuario@endereco:porta`, `ssh://usuario@endereco:porta` e
IPv6 (com colchetes ou puro), e preenche os campos de uma vez. Nada é executado
e nenhuma conexão é aberta: o texto é apenas separado em palavras.

- **O que ele recusa**: texto vazio, qualquer sinal de shell (`;`, `&`, `|`,
  `` ` ``, `$(`, `<`, `>` ou quebra de linha), texto sem endereço, usuário fora
  do padrão Linux, endereço inválido ou porta fora de 1 a 65535. Quando recusa,
  nenhum campo recebe valor inválido.
- **O que ele ignora**: opções do `ssh` sem campo no formulário (como `-v`,
  `-o` ou `-J`) e qualquer comando remoto depois do endereço. Tudo o que ficou
  de fora aparece no aviso da tela.
- **Chave na web**: o campo de chave só é preenchido quando o caminho de `-i`
  bate com um par completo existente em `~/.ssh`. Quando não bate, `-i` entra
  nos itens ignorados.
- **Depois de salvar na web**: ao criar uma máquina em `/machines/new`, a tela
  segue direto para `/machines/<nome>/trust` para confirmar a identidade. Na
  edição (`/machines/<nome>/edit`), ela volta para `/machines/<nome>`.

Ou traga de onde as máquinas já estão. Toda importação mostra primeiro a
prévia, sem gravar nada; depois você escolhe com `--pick` ou `--all`. Na web,
`/machines/import` explica quando usar cada origem, o que ela traz e do que
precisa, e fecha com o cartão **Adicionar à mão**.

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

## Próximo passo

O núcleo calcula um único próximo passo (`nextStep`) para cada máquina a partir
da última leitura guardada, da impressão digital salva e das origens. Esse
cálculo nunca abre conexão SSH nem de rede, e entrega o mesmo resultado na CLI,
na API, no MCP, na web e na TUI. Uma leitura com mais de 24 horas aparece como
antiga, sem trocar o estado da máquina. O disco pede atenção a partir de 90% em
uso. Endereço `.ts.net` ou da faixa `100.64.0.0/10`, bem como origem ou vínculo
do Tailscale, já conta como máquina na rede.

Quando uma máquina tem mais de um motivo, ela recebe apenas o primeiro na ordem
abaixo, do mais grave até o estado em dia:

| Ordem | Passo (`id`) | Nível | O que significa | Por que aparece | Command que resolve |
| --- | --- | --- | --- | --- | --- |
| 1 | `identity-changed` | `error` | Identidade trocada | A chave de host mudou em relação ao `known_hosts` | `machines trust <nome>` |
| 2 | `identity-unknown` | `warn` | Sem identidade | A máquina ainda não tem impressão digital confirmada | `machines trust <nome>` |
| 3 | `needs-key` | `warn` | Precisa de chave | A máquina ainda não aceita uma chave SSH desta máquina | `machines keys install <nome> --key ~/.ssh/id_ed25519.pub` |
| 4 | `never-read` | `info` | Nunca lida | A máquina foi cadastrada, mas o estado nunca foi lido | `machines status <nome>` |
| 5 | `unreachable` | `error` | Não responde | A máquina não respondeu na última leitura | `machines status <nome>` |
| 6 | `access-failed` | `warn` | Recusada ou falhou | O acesso foi recusado ou a leitura falhou por outro motivo | `machines show <nome>` |
| 7 | `disk-full` | `error` | Disco quase cheio | O uso do disco `/` atingiu 90% ou mais na última leitura | `machines ssh <nome>` |
| 8 | `updates` | `warn` | Atualizações pendentes | A última leitura encontrou pacotes prontos para atualizar | `machines update <nome>` |
| 9 | `tailscale` | `info` | Fora do Tailscale | A máquina não está na rede Tailscale | `machines tailscale install <nome>` |
| 10 | `ok` | `ok` | Em dia | Responde, identidade confirmada, disco abaixo de 90%, sem atualizações e no Tailscale | `machines status <nome>` |

No passo `identity-changed`, confira a troca com quem administra a máquina e
remova a chave antiga com `ssh-keygen -R <endereco>` antes de confirmar de novo
com `machines trust <nome>`.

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

## Ações do dia a dia

Depois de confirmar a identidade das máquinas, você pode operar o dia a dia direto pelo módulo:

```bash
setupvibe server machines ssh vps-1
setupvibe server machines run --tag staycloud --dry-run -- uptime
setupvibe server machines update --tag staycloud --yes
setupvibe server machines reboot vps-1 --confirm-name vps-1 --wait
setupvibe server machines remote-init vps-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --dry-run
setupvibe server machines ansible-inventory --project infra --environment prod --group web vps-1 --dry-run
setupvibe server machines runs --machine vps-1
```

As regras dessas ações, sem rodeio:

- **Terminal e comando livre só na CLI e na TUI.** `machines ssh` e `machines run` não existem na web, na API nem no MCP. Um comando livre na API ou no MCP entregaria controle total da máquina a uma sessão ou a um agente. Na web, a tela `/machines/<nome>/terminal` mostra o command da CLI com botão de copiar.
- **Reiniciar pede o nome de cada máquina.** `machines reboot` exige `--confirm-name` com todos os nomes escolhidos. Ele nunca reinicia esta máquina, recusa derrubar todos os managers do Docker Swarm ou quebrar o quórum num mesmo pedido e, quando esta máquina não lê os nós do Swarm, aceita no máximo um manager por vez.
- **"Reinício pedido" não quer dizer que a máquina voltou.** Sem `--wait`, o command encerra assim que o `systemctl reboot` é aceito. Para confirmar que a máquina voltou ligada e com a mesma identidade SSH, passe `--wait` (até 10 minutos).
- **Atualizar não remove pacote.** `machines update` roda `apt-get update` e `apt-get -y upgrade` não interativos em Debian e Ubuntu, mantendo arquivos de configuração locais e sem `dist-upgrade` nem remoção de pacotes. Arch e Omarchy remotos ficam de fora.
- **A senha do sudo só entra no terminal.** Quando uma máquina pede senha do sudo, ela é digitada num campo oculto da CLI ou da TUI e fica só na memória durante a execução. A API recusa `sudo_secret` em todas as operações de `machines`, porque `sudo_secret` é a senha desta máquina, nunca de uma máquina remota.
- **A chave do `remote init` é o arquivo `.pub`.** `machines remote-init` aceita só a chave pública (`.pub`) em `--ssh-key`, nunca a chave privada, e roda sem chave do Tailscale. Para colocar a máquina na rede depois, use `machines tailscale install`.
- **O histórico guarda só um resumo limpo.** `machines runs` lê a tabela `machine_runs` do `service.db` com ação, origem (`cli`, `tui`, `web` ou `mcp`), horário, código, estado e resumo limpo de até 4 KiB. Ele nunca guarda a saída completa nem segredos, mantém 90 dias e até 5.000 linhas, e apaga junto quando a máquina sai da lista.

## O que o módulo não faz

- Não fecha porta, não muda firewall e não desliga o SSH público. Depois de
  passar a usar o endereço da rede Tailscale, isso fica com você.
- Tirar uma máquina da lista (`machines remove`) não muda nada no servidor, nem
  no `known_hosts`. Para tirar a sua chave de lá, rode `machines keys remove`
  antes.
- Terminal e comando livre não passam pela web, pela API nem pelo MCP: eles
  ficam na CLI e na TUI, num terminal. Onde a web não faz uma ação, ela mostra
  o command da CLI com o botão de copiar.
- O MCP só lê a lista e o histórico (`view: runs`), lê o estado agora, instala
  o Tailscale e atualiza pacotes com confirmação. Terminal, comando livre,
  reiniciar, `remote init`, inventário do Ansible, adicionar, importar,
  confirmar identidade, cuidar de chaves e trocar o endereço ficam com uma
  pessoa.

## Onde está cada parte

Os 24 commands `machines` estão no manual de cada edição:
[Remote](../../remote/docs/cli.md), [Server](../../server/docs/cli.md),
[Linux](../../linux/docs/cli.md) e [Omarchy](../../omarchy/docs/cli.md). As
tools `machines` e `machines_action` estão no `mcp.md`, a tela Máquinas
(`--tab machines`) no `tui.md` e a página `/machines` da web no
[guia do serviço web](../user/12-servico-web-api-e-mcp.md).

Voltar para os [conceitos](README.md).
