# ansible-lint

<!-- setupvibe:catalog:start -->

**ansible-lint**: Conferência de playbooks e roles do Ansible.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `26.11.1` | `exact` | opcional | - |
| `macos` | `26.11.1` | `exact` | opcional | - |
| `omarchy` | `26.11.1` | `exact` | opcional | - |
| `linux` | `26.11.1` | `exact` | opcional | - |
| `server` | `26.11.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `debian` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `mint` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `zorin` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `arch` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `omarchy` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `bluefin` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `macos` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |
| `wsl` | `mise` | `pipx:ansible-lint@26.11.1` | - | não |

- **Dependências:** [uv](../languages/uv.md)
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `ansible-lint --version`; (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'pipx:ansible-lint@{version}' -- ansible-lint --version`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/ansible/ansible-lint), [Documentação oficial](https://docs.ansible.com/projects/lint/)

<!-- setupvibe:catalog:end -->

## O que é

O ansible-lint lê os playbooks, as roles e as variáveis de um projeto do [Ansible](ansible.md) e mostra o que está errado antes de qualquer servidor ser alterado. Ele encontra erros de sintaxe, módulos que não existem e hábitos que costumam dar problema, sempre com o arquivo, a linha e a regra. Parte dos achados ele mesmo corrige.

## Como o SetupVibe instala

- **Edições `linux`, `remote`, `macos` e `server`:** instala `pipx:ansible-lint@26.11.1` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [uv](../languages/uv.md).
- **Edição `omarchy`:** instala a mesma versão pelo mise do SetupVibe, com os dados em `~/.setupvibe/omarchy/mise`, sem mexer no mise da Omarchy.
- **Ambiente separado:** o ansible-lint traz um `ansible-core` próprio e fica fora do ambiente do item `ansible`. Atualizar ou remover um não altera o outro.
- **Windows:** o ansible-lint não roda no Windows; use a edição `remote` dentro do WSL.
- **Versão, verificação e idempotência:** a versão `26.11.1` fica fixada com política `exact`. A verificação executa `ansible-lint --version`. Numa segunda execução, se ela passar, o item é pulado (use `--force` para reinstalar).

```bash
setupvibe linux install ansible-lint --dry-run
```

## Onde ficam os arquivos

- **Ambiente gerenciado pelo mise:** `~/.local/share/mise/installs/pipx-ansible-lint/26.11.1/`; na `omarchy`, `~/.setupvibe/omarchy/mise/installs/pipx-ansible-lint/26.11.1/`.
- **Shim no `PATH`:** `~/.local/share/mise/shims/ansible-lint`. Na `omarchy`, um link em `~/.local/bin/ansible-lint`.
- **Configuração do projeto:** `.ansible-lint`, na pasta do projeto, quando você cria um.

## Guia prático

Instale o item antes de conferir um projeto:

```bash
setupvibe linux install ansible-lint
```

Confira o projeto inteiro, na pasta dele, só com as regras básicas e sem acessar a internet:

```bash
ansible-lint --offline --profile basic
```

Confira um arquivo só:

```bash
ansible-lint --offline site.yml
```

Veja todas as regras e quais têm correção automática (`autofix`):

```bash
ansible-lint -L
```

Corrija o que for automático. Este comando altera os arquivos na hora, então salve o trabalho no Git antes:

```bash
ansible-lint --offline --profile basic --fix
```

Os mesmos comandos valem na `omarchy`.

## Configuração

O SetupVibe não grava configuração do ansible-lint. Para guardar o perfil e as regras ignoradas junto do projeto, crie um `.ansible-lint` na pasta dele:

```yaml
profile: basic
skip_list:
  - yaml[line-length]
```

Os perfis vão de `min`, o mais simples, a `production`, o mais exigente.

## Remover

```bash
setupvibe linux remove ansible-lint --dry-run
```

O comando executa `mise unuse --global --yes pipx:ansible-lint`. O Ansible, os seus projetos e os arquivos `.ansible-lint` permanecem intactos.

## Problemas comuns

- **`couldn't resolve module/action`:** falta a coleção do módulo, ou o ansible-lint não a enxerga, porque o ambiente dele é separado. Liste as coleções com `ansible-galaxy collection list` e instale a que falta com `ansible-galaxy collection install` seguido do nome.
- **Projeto antigo com centenas de achados:** comece com `--profile basic`, corrija por partes e suba o perfil depois.
- **`Invalid configuration file`:** a mensagem diz qual campo do `.ansible-lint` não foi aceito. Confira o nome e o valor na [documentação oficial](https://docs.ansible.com/projects/lint/configuring/).

## Links

- [Site oficial do ansible-lint](https://github.com/ansible/ansible-lint) e [Documentação oficial](https://docs.ansible.com/projects/lint/)
- Conceitos: [Ansible](../../conceitos/ansible.md), [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
