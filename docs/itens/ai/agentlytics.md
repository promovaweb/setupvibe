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

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
