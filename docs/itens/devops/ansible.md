# Ansible

<!-- setupvibe:catalog:start -->

**Ansible**: Automação e gerenciamento de configuração.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `14.6.0` | `exact` | opcional | - |
| `macos` | `14.6.0` | `exact` | opcional | - |
| `omarchy` | `14.6.0` | `exact` | opcional | - |
| `linux` | `14.6.0` | `exact` | opcional | - |
| `server` | `14.6.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `debian` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `mint` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `zorin` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `arch` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `omarchy` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `bluefin` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `macos` | `mise` | `pipx:ansible@14.6.0` | - | não |
| `wsl` | `mise` | `pipx:ansible@14.6.0` | - | não |

- **Dependências:** [uv](../languages/uv.md)
- **Verificação:** `ansible --version`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://www.ansible.com/), [Documentação oficial](https://docs.ansible.com/)

<!-- setupvibe:catalog:end -->

## O que é

O Ansible automatiza provisionamento de servidores, configuração de sistemas e deploy de aplicações sobre SSH, sem instalar agente nas máquinas gerenciadas. Ele está no SetupVibe para quem gerencia VPS, clusters Docker Swarm e frotas Linux diretamente do terminal.

## Como o SetupVibe instala

- **Edições `linux`, `remote`, `macos` e `server`:** instala `pipx:ansible@14.6.0` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, usando a dependência [uv](../languages/uv.md) instalada antes.
- **Edição `omarchy`:** instala a mesma versão pelo mise do SetupVibe, com os dados em `~/.setupvibe/omarchy/mise`, sem mexer no mise da Omarchy. O passo extra abaixo é o mesmo.
- **Versão do Python:** a instalação usa o Python 3.14 (`UV_PYTHON=3.14`), que o uv baixa quando falta. O `ansible-core` 2.21, desta versão, não abre com o Python 3.15. Um Ansible já instalado que não abre é refeito com o Python 3.14 quando você instala o item de novo.
- **Passo extra (`ansible:env`):** logo após o `mise`, o SetupVibe injeta `docker[ssh]` e `requests` no ambiente virtual do Ansible via `mise exec -- uv pip install --python <venv>/bin/python docker[ssh] requests` e cria links simbólicos de todos os executáveis `ansible*` (como `ansible`, `ansible-playbook`, `ansible-galaxy`) em `~/.local/bin/`.
- **Windows:** o Ansible não roda como nó de controle nativo no Windows; use a edição `remote` dentro do WSL.
- **Versão, verificação e idempotência:** a versão `14.6.0` fica fixada com política `exact`. O `verify` executa `ansible --version`. Numa segunda execução, se `verify` passar, o item é pulado (use `--force` para reinstalar).

```bash
setupvibe linux install ansible --dry-run
```

## Onde ficam os arquivos

- **Ambiente virtual gerenciado pelo mise:** `~/.local/share/mise/installs/pipx-ansible/14.6.0/`; na `omarchy`, `~/.setupvibe/omarchy/mise/installs/pipx-ansible/14.6.0/`.
- **Shims e links no `PATH`:** shims em `~/.local/share/mise/shims/` e links simbólicos `ansible*` em `~/.local/bin/`.
- **Configuração e coleções do usuário:** `~/.ansible.cfg` (ou `ansible.cfg` no projeto) e coleções em `~/.ansible/collections/`.

## Guia prático

Para criar um projeto, cadastrar máquinas e guardar senhas cifradas sem escrever os arquivos à mão, use `setupvibe linux ansible`. A página de conceito [Ansible](../../conceitos/ansible.md) explica os termos e traz um exemplo completo.

Confira a versão e o caminho do ambiente Python usado pelo Ansible:

```bash
ansible --version
```

Teste a execução local com o módulo `ping`:

```bash
ansible localhost -m ping
```

Execute um comando ad-hoc em um inventário:

```bash
ansible all -i inventory.ini -m command -a "uptime"
```

Simule um playbook sem alterar o destino (`--check`):

```bash
ansible-playbook site.yml -i inventory.ini --check
```

Instale uma coleção do Ansible Galaxy (como `community.docker`):

```bash
ansible-galaxy collection install community.docker
```

## Configuração

A instalação não grava `ansible.cfg` na sua máquina; quem cria um, dentro da pasta do projeto, é `setupvibe linux ansible project init`. Ela prepara apenas o ambiente virtual com os extras `docker[ssh]` e `requests` para que módulos Docker sobre SSH funcionem de imediato.

## Remover

```bash
setupvibe linux remove ansible --dry-run
```

O comando executa `mise unuse --global --yes pipx:ansible`. Se o Ansible tiver sido instalado fora do SetupVibe e adotado pelo `init`, a remoção exige `--force`. Inventários, playbooks e `~/.ansible/` permanecem intactos.

## Problemas comuns

- **`ansible-playbook: command not found` logo após instalar:** `~/.local/bin` ainda não está no `PATH` da sessão atual. Confirme com `echo "$PATH"` e rode `exec $SHELL -l` ou abra um novo terminal.
- **Módulo `community.docker` reclama de `requests` ou `docker` ausentes:** o passo `ansible:env` não rodou ou o `ansible` veio de outro gerenciador. Confirme com `which ansible` e rode `setupvibe linux install ansible --force`.
- **Falha de autenticação SSH em hosts remotos:** valide o acesso antes com `ssh usuario@host` e rode o playbook com `-vvv` para inspecionar a negociação de chave.

## Links

- [Site oficial do Ansible](https://www.ansible.com/) e [Documentação oficial](https://docs.ansible.com/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [Ansible](../../conceitos/ansible.md), [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
