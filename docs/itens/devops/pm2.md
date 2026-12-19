# PM2

<!-- setupvibe:catalog:start -->

**PM2**: Gerenciador de processos Node.js, com início automático opcional.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `7.1.2` | `exact` | opcional | - |
| `macos` | `7.1.2` | `exact` | opcional | - |
| `linux` | `7.1.2` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:pm2@7.1.2` | - | não |
| `debian` | `mise` | `npm:pm2@7.1.2` | - | não |
| `mint` | `mise` | `npm:pm2@7.1.2` | - | não |
| `zorin` | `mise` | `npm:pm2@7.1.2` | - | não |
| `arch` | `mise` | `npm:pm2@7.1.2` | - | não |
| `bluefin` | `mise` | `npm:pm2@7.1.2` | - | não |
| `macos` | `mise` | `npm:pm2@7.1.2` | - | não |
| `wsl` | `mise` | `npm:pm2@7.1.2` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `pm2 --version` (saída esperada: `7.1.2`)
- **Kits:** [Node e JavaScript](../../kits/javascript.md)
- **Links oficiais:** [Site oficial](https://pm2.keymetrics.io/), [Documentação oficial](https://pm2.keymetrics.io/docs/usage/quick-start/)

<!-- setupvibe:catalog:end -->

## O que é

O PM2 é um gerenciador de processos para aplicações Node.js que mantém serviços em execução em segundo plano, reinicia processos em falha, centraliza logs e pode restaurar aplicações após reinicialização. No SetupVibe, ele compõe o kit JavaScript e serve de dependência para o [Agentlytics](../ai/agentlytics.md).

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `npm:pm2@7.1.2` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes npm:pm2@7.1.2`, sem sudo, depois de garantir a dependência [Node.js](../languages/node.md).
- **Início automático opcional no Linux:** ao rodar `auto` com início automático do PM2 habilitado, o SetupVibe executa o passo `pm2-autostart`, salvando a lista atual (`mise exec -- pm2 save --force`) e registrando o serviço `systemd` para o seu usuário com sudo (`pm2 startup systemd -u <usuário> --hp <home>`).
- **Versão, verificação e idempotência:** versão `7.1.2` fixada (`exact`). O `verify` executa `pm2 --version` esperando `7.1.2`. Se já estiver instalado nessa versão, novas execuções pulam o passo.

```bash
setupvibe linux install pm2 --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-pm2/7.1.2/` e shim em `~/.local/share/mise/shims/pm2`.
- **Estado, logs e dump de processos:** `~/.pm2/` (incluindo `~/.pm2/dump.pm2` e `~/.pm2/logs/`).
- **Serviço systemd (quando habilitado):** unit `pm2-<usuário>.service` em `/etc/systemd/system/`.

## Guia prático

Inicie uma aplicação em segundo plano com nome definido:

```bash
pm2 start app.js --name minha-api
```

Liste os processos ativos e acompanhe logs em tempo real:

```bash
pm2 list
pm2 logs minha-api
```

Monitore CPU e memória ao vivo:

```bash
pm2 monit
```

Reinicie, pare ou remova um processo da lista:

```bash
pm2 restart minha-api
pm2 delete minha-api
```

Salve a lista atual para restaurar no boot:

```bash
pm2 save
```

## Configuração

O PM2 guarda seus dados em `~/.pm2/`. O SetupVibe só cria o serviço `systemd` quando você ativa o início automático no fluxo `auto`; fora isso, não altera arquivos de configuração do PM2.

## Remover

```bash
setupvibe linux remove pm2 --dry-run
```

A remoção roda `mise unuse --global --yes npm:pm2`. Os logs e arquivos em `~/.pm2/` permanecem na pasta do usuário. Se o [Agentlytics](../ai/agentlytics.md) estiver selecionado, o SetupVibe exige `--force` para remover o PM2.

## Problemas comuns

- **Processos somem após reiniciar o servidor:** faltou salvar a lista ou registrar o serviço de boot. Confirme com `systemctl status "pm2-$USER"`, rode `pm2 save` e, se necessário, `pm2 startup`.
- **Versão do PM2 divergente do catálogo:** outra cópia global do npm está antes dos shims do mise no `PATH`. Confirme com `which -a pm2` e rode `setupvibe linux doctor`.
- **Daemon do PM2 travado após atualização de Node:** rode `pm2 update` para recarregar o daemon em memória com o runtime atual.

## Links

- [Site oficial do PM2](https://pm2.keymetrics.io/) e [Guia rápido oficial](https://pm2.keymetrics.io/docs/usage/quick-start/)
- Kit: [Node e JavaScript](../../kits/javascript.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
