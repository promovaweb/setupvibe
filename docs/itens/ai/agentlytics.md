# Agentlytics

<!-- setupvibe:catalog:start -->

**Agentlytics**: Painel de uso dos agentes de código, rodando pelo PM2.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.13` | `exact` | opcional | - |
| `macos` | `0.2.13` | `exact` | opcional | - |
| `linux` | `0.2.13` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `debian` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `mint` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `zorin` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `arch` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `bluefin` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `macos` | `mise` | `npm:agentlytics@0.2.13` | - | não |
| `wsl` | `mise` | `npm:agentlytics@0.2.13` | - | não |

- **Dependências:** [Node.js](../languages/node.md), [PM2](../devops/pm2.md)
- **Verificação:** `node -e "const fs=require('fs'),p=require('path'),cp=require('child_process');const d=cp.execFileSync('mise',['where','npm:agentlytics@{version}'],{encoding:'utf8'}).trim();const f=[p.join(d,'node_modules/agentlytics/package.json'),p.join(d,'lib/node_modules/agentlytics/package.json')].find(fs.existsSync);if(!f)process.exit(1);console.log(JSON.parse(fs.readFileSync(f,'utf8')).version)"` (saída esperada: `0.2.13`)
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://www.npmjs.com/package/agentlytics)

<!-- setupvibe:catalog:end -->

## O que é

O Agentlytics coleta métricas locais de uso dos seus agentes de código (sessões, tokens e histórico) e serve um painel web local na porta `4637` gerenciado pelo [PM2](../devops/pm2.md). Ele está no kit de IA do SetupVibe para acompanhar o consumo entre vários agentes na mesma máquina.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `npm:agentlytics@0.2.13` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, após as dependências [Node.js](../languages/node.md) e [PM2](../devops/pm2.md).
- **Passo extra (`agentlytics:native`):** o backend `npm:` do `mise` pode pular scripts de ciclo de vida de módulos nativos. Logo após instalar, o SetupVibe verifica se `better_sqlite3.node` existe dentro do pacote `better-sqlite3` e, se faltar, executa `prebuild-install` (ou `npm rebuild better-sqlite3`) automaticamente.
- **Versão, verificação e idempotência:** versão `0.2.13` fixada (`exact`). O `verify` consulta `mise where npm:agentlytics@0.2.13` e confere a versão no `package.json` do pacote instalado.

```bash
setupvibe linux install agentlytics --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-agentlytics/0.2.13/` e shim em `~/.local/share/mise/shims/agentlytics`.
- **Cache e banco local:** `~/.agentlytics/`.

## Guia prático

Gere apenas o cache local sem manter o servidor rodando:

```bash
agentlytics --collect
```

Suba o painel em segundo plano com o PM2 e confira o processo:

```bash
pm2 start agentlytics --name agentlytics
pm2 list
```

Acompanhe logs ou force uma nova coleta reiniciando o processo:

```bash
pm2 logs agentlytics
pm2 restart agentlytics
```

Com o serviço ativo, abra `http://localhost:4637` no navegador (em máquina remota, use um túnel SSH `ssh -L 4637:127.0.0.1:4637 usuario@servidor`).

## Configuração

O Agentlytics lê os diretórios locais dos agentes instalados na máquina e grava seu cache SQLite em `~/.agentlytics/`. O SetupVibe não grava arquivo de configuração próprio para ele.

## Remover

```bash
setupvibe linux remove agentlytics --dry-run
```

A remoção roda `mise unuse --global --yes npm:agentlytics`. Se houver um processo ativo no PM2, pare e remova com `pm2 delete agentlytics`; o cache em `~/.agentlytics/` é preservado.

## Problemas comuns

- **Erro `Could not locate the bindings file` (`better_sqlite3.node`):** o módulo nativo não foi compilado ou baixado. Rode `setupvibe linux install agentlytics --force` para reaplicar o passo `agentlytics:native`.
- **Painel não abre na porta `4637`:** verifique se o processo está ativo com `pm2 list` e inspecione `pm2 logs agentlytics`.
- **Dados desatualizados no painel:** apague `~/.agentlytics` e rode `agentlytics --collect` (ou `pm2 restart agentlytics`) para refazer a leitura completa.

## Links

- [Pacote oficial do Agentlytics no npm](https://www.npmjs.com/package/agentlytics)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
