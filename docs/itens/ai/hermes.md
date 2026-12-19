# Hermes Agent

<!-- setupvibe:catalog:start -->

**Hermes Agent**: Agente da Nous Research. O instalador dele altera o .bashrc e o .profile.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `latest` | `managed` | opcional | - |
| `macos` | `latest` | `managed` | opcional | - |
| `linux` | `latest` | `managed` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `debian` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `mint` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `zorin` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `arch` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `bluefin` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `macos` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |
| `wsl` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | não |

- **Dependências:** Nenhuma.
- **Verificação:** `hermes --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://github.com/NousResearch/hermes-agent)

<!-- setupvibe:catalog:end -->

## O que é

O Hermes Agent (`hermes`) é o agente de terminal da Nous Research com suporte a múltiplos modelos, chat interativo, execução em worktree Git e consultas pontuais. Ele compõe o kit de IA do SetupVibe nas edições `linux`, `remote` e `macos`.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** baixa o script oficial `https://hermes-agent.nousresearch.com/install.sh` em `~/.setupvibe/tmp/hermes-installer` e o executa com `bash`, sem sudo.
- **Atenção aos arquivos de shell:** o próprio instalador oficial do Hermes altera `~/.bashrc` e `~/.profile` para adicionar o diretório do binário ao `PATH`.
- **Versão, verificação e idempotência:** política `managed` (`latest`). O `verify` executa `hermes --version`. Numa segunda execução, se responder, o passo é pulado.

```bash
setupvibe linux install hermes --dry-run
```

## Onde ficam os arquivos

- **Binário:** instalado pelo script oficial em `~/.local/bin/hermes` (ou na pasta configurada pelo instalador da Nous Research).
- **Configuração e estado do usuário:** `~/.hermes/`.
- **Arquivos de shell tocados pelo instalador oficial:** `~/.bashrc` e `~/.profile`.

## Guia prático

Confira a versão instalada:

```bash
hermes --version
```

Escolha o modelo e configure o provedor:

```bash
hermes model
```

Abra uma sessão de chat interativa no projeto:

```bash
hermes chat
```

Rode uma pergunta única sem modo interativo:

```bash
hermes -z "liste os arquivos de configuração"
```

## Configuração

O login, provedor e chave de API são configurados pelo próprio `hermes` (com `hermes model` ou variáveis de ambiente do provedor escolhido) e salvos em `~/.hermes/`. O SetupVibe não grava chaves nessa pasta; revise o diff de `~/.bashrc` e `~/.profile` caso você versione esses arquivos.

## Remover

```bash
setupvibe linux remove hermes --dry-run
```

Por usar o método `installer`, `remove` orienta seguir as instruções do fornecedor: remova o binário `hermes`, a pasta `~/.hermes/` e as linhas adicionadas pelo instalador em `~/.bashrc` e `~/.profile`.

## Problemas comuns

- **`hermes: command not found`:** recarregue o shell com `exec $SHELL -l` para carregar o `PATH` atualizado.
- **Alterações inesperadas em `~/.bashrc` ou `~/.profile`:** o script oficial do Hermes acrescenta sua linha de `PATH` nesses arquivos; verifique o final de ambos se você gerencia dotfiles em Git.

## Links

- [Repositório oficial do Hermes Agent](https://github.com/NousResearch/hermes-agent)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
