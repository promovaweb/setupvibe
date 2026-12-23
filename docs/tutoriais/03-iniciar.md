# Iniciar e usar no dia a dia

Este tutorial percorre o uso diário do SetupVibe 2: abrir a TUI, rodar um
command pela CLI com e sem `--json`, registrar o MCP num agente e, nas edições
com serviço, subir a interface web, criar o primeiro acesso e parar o serviço.
No fim, você também troca o tema de cores pela web e pela TUI.

## O que você vai conseguir

- abrir a TUI e andar pelos módulos;
- rodar um command e ler a saída em texto e em JSON;
- registrar o servidor MCP no Claude Code, no Codex ou no OpenCode;
- subir o serviço web, entrar com o código de configuração e o PIN e conferir
  os endereços;
- instalar o serviço como unit do systemd e parar o processo;
- escolher um dos 21 temas de cores.

## Antes de começar

- o binário do SetupVibe 2 instalado, como no tutorial
  [01-instalar](01-instalar.md);
- a edição da máquina escolhida, ou o prefixo em cada comando;
- um terminal interativo para a TUI;
- para o serviço, uma edição Remote, Linux, Omarchy ou Server, uma porta livre
  e, se você for acessar por Tailscale, o `tailscale` conectado.

O `service run` roda com a sua conta. O `service install` grava uma unit do
systemd e usa `sudo`. Você não precisa de root para a TUI, o CLI ou o MCP.

## 1. Abra a TUI

Num terminal de verdade, o binário sem argumentos abre a TUI no Início:

```bash
setupvibe
```

Para abrir direto numa edição, passe o prefixo:

```bash
setupvibe linux
```

A tela mostra um cartão por módulo, o resumo de cada um e a faixa de próximo
passo. Numa instalação nova, o próximo passo é concluir o `init`.

![Início da TUI da edição Linux, com os cartões dos módulos](../images/tui/linux-inicio.png)

As teclas que bastam na primeira sessão:

| Tecla | Ação |
| --- | --- |
| `1` a `9` e `0` | abre o módulo com o número |
| `←` `→` `↑` `↓` | move entre os cartões do Início |
| `Enter` | abre o cartão selecionado |
| `Esc` | volta ao Início; no Início, sai |
| `P` | abre o seletor de tema de cores |
| `T` | alterna escuro e claro |
| `L` | alterna o idioma |
| `E` | abre a escolha de edição |
| `?` | mostra a lista completa de teclas |
| `q` | sai |

Fora de um terminal, o binário imprime a ajuda e sai com 2. O comando
explícito `setupvibe linux tui` sem TTY sai com 8, `NO_TTY`.

## 2. Rode um command pela CLI

O CLI usa a mesma gramática em todas as edições. Para conferir os itens
selecionados:

```bash
setupvibe linux check
```

```text
✓ node v24.22.3
✓ pandoc pandoc 3.1.11.1 Features: -server +lua
✓ weasyprint WeasyPrint version 62.3
…
```

Cada linha começa com `✓` quando o item passa na verificação. O comando não
altera nada e responde com exit code 0 quando tudo confere e 10 quando algum
item falha.

A mesma consulta em JSON sai no envelope que um script lê:

```bash
setupvibe linux check --json
```

```json
{
  "ok": true,
  "command": "setupvibe check",
  "data": {
    "system": "debian",
    "results": [
      {
        "id": "node",
        "status": "ok",
        "output": "v24.22.3",
        "expected": "v24.22.3"
      }
    ]
  }
}
```

O campo `data.results` continua com os outros itens. Com `--json`, o erro
também sai em JSON, no formato `{ "ok": false, "command": "...", "error": ... }`.
O exit code continua sendo a resposta principal: leia o número e o envelope.

## 3. Ligue o MCP para um agente

O servidor MCP roda dentro do mesmo executável sobre stdio. O `mcp install`
registra esse servidor nos clientes que encontrar na máquina. Comece pelo
plano:

```bash
setupvibe linux mcp install --dry-run
```

```text
- codex: not installed
- opencode: not installed
mcp-install (dry run)

1. Add the SetupVibe MCP server to Claude Code (user scope)
   $ /home/luizeof/.local/bin/claude mcp add --scope user setupvibe -- setupvibe linux mcp
   skipped when: /home/luizeof/.local/bin/claude mcp get setupvibe
```

O plano mostra o comando de cada cliente encontrado e a condição que faz o
passo ser pulado numa segunda execução. Para aplicar:

```bash
setupvibe linux mcp install
```

O servidor fica registrado com a edição ativa, como `setupvibe linux mcp`.
Para ver as tools que ele expõe:

```bash
setupvibe linux mcp --list
```

```text
MCP server setupvibe v2.0.0-dev.102

Tools:
  about  Version, executable, runtime, platform and credits of the binary.
  exit_codes  Process exit-code table.
  skill  Embedded documentation, whole or by topic.
  config_list  Every settings.json key with its effective value.
  …
```

Um cliente que já conhece o comando também pode iniciar o servidor direto:

```bash
setupvibe linux mcp
```

Nesse modo, o processo fala apenas o protocolo em stdout e escreve o
diagnóstico em stderr. Ele fica aberto até o cliente encerrar.

## 4. Suba o serviço web

O serviço existe nas edições Remote, Linux, Omarchy e Server. Ele mantém um
servidor HTTP, mede o sistema a cada minuto e guarda sete dias de histórico. O
endereço padrão é `0.0.0.0:7373`.

### Em primeiro plano

```bash
setupvibe linux service run
```

```text
SetupVibe setup code: <código>  (open the web interface, type it and choose the 6-digit PIN)
{"time":"2026-12-07T19:09:06.652Z","event":"auth","source":"auth","message":"No account yet: the setup code is shown on the terminal of the machine.","name":"setup_pending"}
{"time":"2026-12-07T19:09:06.658Z","event":"start","message":"Service listening on 0.0.0.0:7373."}
SetupVibe service listening on 0.0.0.0:7373. Stop it with Ctrl+C.
```

As linhas JSON são o log do serviço, que também fica em
`~/.setupvibe/logs/service.log`. A primeira linha traz o código de
configuração, usado no primeiro acesso.

Para escolher o endereço e a porta:

```bash
setupvibe linux service run --host 127.0.0.1 --port 7641
```

O `--host` e o `--port` vencem as chaves `service.host` e `service.port`
naquela execução. A linha final muda para o endereço escolhido.

Para ouvir só na tailnet, use o endereço IPv4 que o Tailscale deu à máquina:

```bash
setupvibe linux service run --host "$(tailscale ip -4)"
```

O comando `tailscale ip -4` imprime o IPv4 da máquina na tailnet. O serviço
passa a aceitar conexões por esse endereço, sem abrir a porta na rede local.

### Primeiro acesso

Abra no navegador o endereço do serviço. Sem conta, qualquer página leva
para `/setup`.

![Tela Primeira execução, com o código do terminal, o PIN de seis dígitos e as permissões](../images/web/primeira-execucao.png)

1. Copie o código que o `service run` mostrou. O `service status` repete o
   código na linha `Account`. O código prova que você tem acesso ao terminal
   da máquina, e errar conta no limite de tentativas.
2. Escolha um PIN de exatamente 6 dígitos e confirme. O serviço recusa PIN
   fraco, como seis dígitos iguais, sequências como `123456` e `654321` e PINs
   comuns.
3. Ligue ou deixe desligadas as permissões da API e do Docker. A API aceita
   chamadas com a chave em `/api/v1`; a sessão do navegador funciona sem ela.
   O Docker deixa o serviço abrir o socket para ler e mudar contêineres.
4. Use **Criar conta**. A conta é gravada, o código é apagado e a sessão abre.

Uma segunda tentativa de criar conta recebe `409 already_configured`. Quando
você esquecer o PIN, troque pelo terminal da máquina:

```bash
printf '%s\n' "$NOVO_PIN" | setupvibe linux service reset-pin --pin-stdin
```

```text
✓ New PIN saved. 1 session ended. Sign in again in the web interface.
```

### Como unit do systemd

Veja o plano antes de gravar:

```bash
setupvibe linux service install --dry-run
```

```text
service install (dry run)

Unit: /etc/systemd/system/setupvibe.service
…
4. Enable and start setupvibe.service
   $ sudo systemctl enable --now setupvibe.service
```

Para aplicar, repita sem `--dry-run`. O `--yes` pula a confirmação. A unit usa
a conta que rodou o comando, ou root na edição Server, e não carrega segredo.
Fora da edição Server, os passos usam `sudo -n`; se o sudo pedir senha numa
execução sem terminal, o comando sai com 13, `SUDO_PASSWORD`.

### Confira o estado e os endereços

```bash
setupvibe linux service status
```

```text
Service

  Unit             not installed
  Process          running (PID 3506605)
  Address          0.0.0.0:7373 (in use)
  Last collection  2026-12-07T19:10:00.000Z
  Account          not created; setup code <código>
  Entry            open
  API              off
  Docker access    off
  API key          none
  MCP URL          off
  Executable       2.0.0-dev.102
```

`Address` termina com `(in use)` quando o serviço em execução gravou o
endereço. Com o serviço parado, a linha lê as chaves `service.host` e
`service.port` e diz que o serviço não está rodando.

```bash
setupvibe linux service url
```

```text
http://<ip-da-rede-local>:7373  ens18
http://<ip-do-tailscale>:7373  tailscale0  Tailscale
```

A segunda linha aparece marcada como `Tailscale`. Use um desses endereços no
navegador ou no cliente de API. A saída termina com as linhas `API` e
`OpenAPI`, que apontam para `/api-docs` e para `/api/v1/openapi.json`.

### Pare o serviço

No primeiro plano, `Ctrl+C` ou SIGTERM param o serviço e gravam o banco. Na
unit do systemd:

```bash
sudo systemctl stop setupvibe.service
```

Para parar e remover a unit, use `setupvibe linux service uninstall`. O
`service.db`, a conta e as chaves ficam na pasta de dados.

## 5. Escolha o tema de cores

O SetupVibe tem 21 temas de cor. O padrão é `marinho`. O tema de cor é
independente do modo escuro, claro ou do sistema.

| Id | Nome | Ideia |
| --- | --- | --- |
| `marinho` | Marinho | Padrão. Marinho profundo, chumbo e limão. |
| `petroleo` | Petróleo | O tema atual, mantido para quem já usa. |
| `marca` | SetupVibe | As cores oficiais da pasta brand/. |
| `monocromo` | Monocromo | Alto contraste, sem cor de destaque. |
| `ambar` | Âmbar | Monitor de fósforo âmbar, quente. |
| `fosforo` | Fósforo | Terminal clássico de fósforo verde. |
| `floresta` | Floresta | Verde-mata com areia. |
| `oceano` | Oceano | Azul-petróleo profundo com coral. |
| `ameixa` | Ameixa | Ameixa escura com rosa. |
| `vinho` | Vinho | Bordô com dourado. |
| `cobre` | Cobre | Carvão quente com cobre. |
| `promovaweb` | Promovaweb | Cores oficiais da marca Promovaweb, petróleo profundo e turquesa. |
| `tokyonight` | Tokyo Night | A paleta clássica da TUI do SetupVibe, em modo escuro e Tokyo Day. |
| `indigo` | Índigo | Ardósia anil com índigo elétrico. |
| `ametista` | Ametista | Pedra escura com violeta mineral. |
| `carmim` | Carmim | Obsidiana escura com vermelho carmim. |
| `brasa` | Brasa | Carvão de forja com laranja vivo. |
| `farol` | Farol | Basalto escuro com amarelo sinalização. |
| `fucsia` | Fúcsia | Noite fria com magenta vibrante. |
| `jade` | Jade | Ardósia verde com pedra jade. |
| `linho` | Linho | Papel creme quente com oliva e barra lateral clara, feito para o claro. |

Na web, abra **Configurações** e depois **Aparência**, no endereço
`/settings/appearance`, e escolha o tema. A escolha vale para a máquina e
aparece também na TUI.

Na TUI, pressione `P` em qualquer tela. O seletor abre no tema ativo; use
`↑` e `↓` ou `j` e `k`, confirme com `Enter` e feche com `Esc`. Na tela
Serviço, a tecla `c` abre o mesmo seletor. A escolha fica em `tui.palette` no
`settings.json`.

Pelo CLI:

```bash
setupvibe linux config set tui.palette oceano
setupvibe linux config get tui.palette
```

```text
oceano
```

Para trocar só o brilho, sem mexer no tema de cor:

```bash
setupvibe linux config set tui.theme day
```

Os valores de `tui.theme` são `night`, `day` e `terminal`. `night` é o padrão.
A web guarda o modo no navegador; o tema de cor e o modo não se sobrescrevem.

## Como conferir que deu certo

Rode as quatro consultas:

```bash
setupvibe linux check --json
setupvibe linux mcp --list
setupvibe linux service status
setupvibe linux config get tui.palette
```

Você deve ver `"ok": true` no JSON do `check`, a lista de tools do MCP, o
estado do serviço com o endereço e o tema que você escolheu.

## Problemas comuns

| Saída | Causa | O que fazer |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` fora do `PATH` | abra um terminal novo ou acrescente a pasta ao `PATH` |
| exit code 8, `NO_TTY` | `tui` sem terminal interativo | abra um terminal de verdade ou use o CLI |
| `Cannot listen on 0.0.0.0:7373: the port is in use.` | outra instância ou outro processo na porta | pare a outra instância ou use `--port` |
| `error This PIN is too easy to guess: avoid six equal digits, runs like 123456 or 654321 and common PINs. Nothing changed. [2 USAGE]` | PIN fraco no `service reset-pin` | escolha outro PIN de seis dígitos |
| `409 already_configured` | a conta do serviço já existe | entre com o PIN em vez de criar a conta |
| `423 login_locked` | vinte PINs errados em uma hora | espere 15 minutos ou rode `service reset-pin` no terminal |
| `service` não existe | a edição não tem serviço | use Remote, Linux, Omarchy ou Server |

## Para onde ir depois

O capítulo [A TUI](../user/04-a-tui.md) detalha cada módulo, o mouse e o
idioma. O capítulo [Agentes de IA e MCP](../user/08-agentes-e-mcp.md) mostra
as tools por edição e a configuração nos clientes. O capítulo
[Serviço, web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md) cobre
a interface web, a API em `/api/v1`, o MCP por HTTP e a proteção do acesso.

Para a instalação e o primeiro conjunto de itens, volte ao
[01-instalar](01-instalar.md). Para atualizar depois, use
[02-atualizar](02-atualizar.md).
