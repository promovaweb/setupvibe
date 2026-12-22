# IA

<!-- setupvibe:catalog:start -->

**IA**: Agentes de código no terminal (Claude Code, Codex, OpenCode, Antigravity), skills e Herdr.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Claude Code](../itens/ai/claude-code.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [Codex](../itens/ai/codex.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [OpenCode](../itens/ai/opencode.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 4 | [GitHub Copilot CLI](../itens/ai/copilot.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [Kimi Code](../itens/ai/kimi.md) | Agentes de IA | `linux`, `remote`, `macos` |
| 6 | [Antigravity CLI](../itens/ai/antigravity.md) | Agentes de IA | `linux`, `remote`, `macos` |
| 7 | [Skills CLI](../itens/ai/skills.md) | Agentes de IA | `linux`, `remote`, `macos`, `server` |
| 8 | [Herdr](../itens/ai/herdr.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [Agentlytics](../itens/ai/agentlytics.md) | Agentes de IA | `linux`, `remote`, `macos` |
| 10 | [Hermes Agent](../itens/ai/hermes.md) | Agentes de IA | `linux`, `remote`, `macos` |
| 11 | [Spec Kit](../itens/ai/spec-kit.md) | Agentes de IA | `linux`, `remote`, `macos` |
| 12 | [n8n CLI](../itens/ai/n8n-cli.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 13 | [Muse Code](../itens/ai/muse.md) | Agentes de IA | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `ai` centraliza os principais agentes de código no terminal, o multiplexador Herdr para sessões de agentes, o Skills CLI usado por `setupvibe skill`, o painel de métricas Agentlytics, o Hermes Agent e o Spec Kit do GitHub (`specify`).

É indicado para quem trabalha com múltiplos agentes de IA no terminal e quer manter CLIs, skills, orquestração e acompanhamento prontos na mesma máquina.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para preparar o `mise` e `~/.setupvibe/`. Alguns itens do kit dependem de `node`, `uv` ou `pm2` (o SetupVibe inclui essas dependências automaticamente no plano quando faltam).
- **Permissões e rede:** acesso à internet para baixar os CLIs pelos canais oficiais. Os itens rodam no espaço do usuário e não exigem `sudo`. O Antigravity CLI valida integridade por manifesto SHA-512 antes de instalar.
- **Contas dos provedores:** o kit instala os binários, mas cada agente exige autenticação própria (login OAuth ou chave de API) apenas para os serviços que você realmente usa.
- **Diferenças por edição:** em `linux`, `remote` e `macos`, entram os 11 itens. Na `omarchy`, entram `claude-code`, `codex`, `opencode`, `copilot` e `herdr`. Na `server`, entram `claude-code`, `codex`, `opencode`, `copilot`, `skills` e `herdr`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show ai
```

Você verá a lista dos itens disponíveis na edição ativa, as versões fixadas e o que já está instalado ou pendente.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install ai --dry-run
```

O comando lista cada instalador oficial e cada pacote via `mise` sem alterar a máquina, além de avisar se algum CLI já existe fora do `mise` (por exemplo em `~/.npm-global/bin` ou `~/.opencode/bin`).

### 3. Leia o plano

Confira os 11 itens possíveis e escolha quais realmente quer manter:

- **Agentes de código:** [Claude Code](../itens/ai/claude-code.md), [Codex](../itens/ai/codex.md), [OpenCode](../itens/ai/opencode.md), [GitHub Copilot CLI](../itens/ai/copilot.md), [Kimi Code](../itens/ai/kimi.md), [Antigravity CLI](../itens/ai/antigravity.md) (`agy`) e [Hermes Agent](../itens/ai/hermes.md).
- **Orquestração e ecossistema:** [Skills CLI](../itens/ai/skills.md) instala e gerencia skills de agentes; [Herdr](../itens/ai/herdr.md) organiza abas e sessões de agentes no terminal; [Agentlytics](../itens/ai/agentlytics.md) acompanha uso e sessões (rodando via PM2); [Spec Kit](../itens/ai/spec-kit.md) (`specify`) estrutura especificações do GitHub.

### 4. Instale o kit (usando `--exclude` para omitir agentes que você não usa)

```bash
setupvibe linux bundle install ai
```

É comum instalar apenas os agentes com os quais você tem conta ativa. Use `--exclude` com nomes separados por vírgula:

```bash
setupvibe linux bundle install ai --exclude kimi,antigravity
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar `~/.local/bin` e os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **IA** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar os agentes que não deseja instalar e pressione `i` para confirmar o plano.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **IA** (`/inventory/kit-ai`), desative as chaves dos agentes que não usa e clique em **Instalar**.

## Conferir

Valide os binários instalados pelo SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Depois, confira os comandos no terminal e autentique apenas os agentes que você usa:

```bash
claude --version
codex --version
opencode --version
herdr --version
setupvibe linux skill list
```

Para fazer login nos agentes escolhidos, rode o comando interativo de cada um (por exemplo `claude`, `codex login` ou `agy --version` para confirmar o binário do Antigravity).

## Remover

Remova cada agente ou ferramenta individualmente, revisando antes com `--dry-run`:

```bash
setupvibe linux remove herdr --dry-run
setupvibe linux remove kimi antigravity herdr
```

**O que fica na máquina:** credenciais e tokens salvos pelos próprios agentes (por exemplo `~/.claude`, `~/.codex`, `~/.config/opencode`, `~/.gemini`), histórico de sessões, skills já instaladas nos seus repositórios e runtimes compartilhados (`node`, `uv`, `pm2`).

## Problemas comuns

- **Outro binário do agente responde no lugar da versão do SetupVibe:** uma instalação anterior via `npm install -g` ou instalador próprio aparece antes dos shims do `mise` no `PATH`. Confirme com `which -a codex claude opencode` e ajuste a ordem do `PATH` no seu arquivo `.local` ou remova a cópia antiga.
- **Agente instalado falha ao abrir por falta de autenticação:** o SetupVibe não armazena nem solicita chaves de API dos provedores durante o `bundle install`. Confirme rodando o agente diretamente (por exemplo `claude` ou `codex`) e conclua o login no navegador ou exporte a variável de API esperada.
- **`agentlytics` não aparece rodando em segundo plano:** o painel depende do PM2. Confirme o estado com `pm2 list` e verifique se `pm2` está acessível com `setupvibe linux check`.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
