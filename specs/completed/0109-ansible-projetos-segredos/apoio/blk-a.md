# Especificação integrada: Ansible: projetos, máquinas e segredos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0109 |
| Slug | 0109-ansible-projetos-segredos |
| Status | Draft |
| Effort | 9 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Módulo novo com projetos, edição de inventário que preserva comentários, segredos do Ansible Vault e chaves por ambiente, em cinco superfícies e seis edições, com uma tabela nova e tratamento de segredo em todas as camadas. |
| ClickUp Task | 17tr6jhmr68 |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (módulo Ansible na web e aba Ansible na TUI) |
| Atualizada em | 2026-12-28 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe instala o Ansible e para aí. Quem o usa edita YAML à mão,
digita a senha do Vault a cada execução, abre e cifra o arquivo inteiro para
trocar uma senha e, às vezes, deixa a senha aberta no repositório. O Luiz
pediu em 27/12/2026 "suporte total do ansible no cli, mcp e api" e "facilitar
o uso do ansible gerir secrets, etc", e em 28/12/2026 restringiu o programa
a "apenas a implementação do ansible mesmo".

#### Resultado desejado

O operador cadastra um projeto do Ansible, vê e edita as máquinas, cria e
troca segredos um a um sem lidar com a senha do Vault e descobre senhas
abertas, pela CLI, pela API, pelo MCP, pela web e pela TUI. O projeto segue
no formato do Ansible e funciona sem o SetupVibe.

#### Métricas de sucesso

- Trocar uma senha de um ambiente leva uma ação, sem digitar a chave do
  Vault e sem abrir o arquivo.
- Um projeto que já existia é cadastrado sem nenhuma mudança nos arquivos.
- Nenhum valor de segredo sai pela API, pelo MCP ou por registro, conferido
  por teste e pelo ensaio com o Ansible real.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Ensaio em 28/12/2026 com o ansible-core 2.19.4 numa pasta temporária:
  um programa com nome terminado em `-client` recebe `--vault-id <ambiente>`
  e entrega a chave pela saída padrão; `ansible-vault encrypt` lê da entrada
  padrão e escreve na saída padrão, sem arquivo aberto no disco;
  `ansible-vault rekey` aceita dois clientes; `ANSIBLE_VAULT_IDENTITY_LIST`
  vale para `ansible` e `ansible-inventory`.
- No mesmo ensaio, `ansible-inventory --list` devolveu o valor aberto das
  variáveis cifradas, e sem a chave falhou com código 4. Por isso a leitura
  do inventário passa pela máscara (NFR-002).
- Leitura do SetupVibe em 27/12/2026: o Ansible é um item do inventário das
  edições linux e server, com guia, manual e aliases; não há command, rota,
  tool nem tela. O cofre `credentials.json` (AES-256-GCM) já guarda os
  tokens do Proxmox.

#### Fontes e contexto consultados

- `specs/inbox/` (captura do suporte ao Ansible) e a conversa de 27 e
  28/12/2026.
- `specs/completed/0090-*` (módulo novo com cadastro) e
  `0100-proxmox-armazenamento/` (senha por rota própria), com os relatórios.
- `shared/core/config/credentials.ts`, `shared/exec/runner.ts`,
  `migrations/service/`, `shared/service/api/`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/`, `web/src/modules/`.

#### Documentação consultada

- Manual do Ansible: `ansible-vault`, `--vault-id` e programas cliente,
  `ansible-inventory`, precedência de variáveis, estrutura recomendada com
  um inventário por ambiente e o par `vars.yml` e `vault.yml`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: o ensaio está descrito acima.

#### Dúvidas respondidas

- Onde ficam os segredos: no projeto, cifrados com Ansible Vault, e só a
  chave no cofre do SetupVibe (resposta do Luiz em 27/12/2026).
- Quem usa: só o Luiz, com autor registrado em cada operação (27/12/2026).
- Escopo: só o Ansible, sem cadastro central de máquinas, Tailscale, Swarm
  à distância nem VPN (28/12/2026).
- Ordem: esta parte primeiro; execução de playbooks e complementos vêm nas
  specs seguintes (plano aprovado em 28/12/2026).

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- Cadastro, criação e leitura de projetos do Ansible.
- Leitura e edição de ambientes, máquinas, grupos e variáveis.
- Teste de conexão, dados das máquinas e diagnóstico do projeto.
- Segredos no Ansible Vault, procura e proteção de senhas abertas.
- Chave de cada ambiente no cofre do SetupVibe.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, TUI e manuais.

#### Fora de escopo

- Executar, simular e conferir playbooks, comando avulso e histórico de
  execuções (próxima spec).
- Galaxy, documentação de módulos, lint e modelos de playbook (spec
  seguinte).
- Windows nativo: o Ansible não roda ali como máquina de controle.
- Cadastro central de máquinas, Tailscale, Swarm à distância, VPN e
  ligação com o Proxmox.
- Editor visual de playbooks, vários usuários e permissões.
- Cofres externos, como 1Password, Bitwarden e HashiCorp Vault.

#### Atores

- Operador: Luiz, pela CLI, TUI e web (Tailscale).
- Agente: pelo MCP, sem acesso a valor de segredo nem a chave.
- Máquinas administradas, alcançadas por SSH pelo próprio Ansible.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026). A exceção
  é o que mostra ou recebe valor de segredo e chave, e as remoções de
  segredo, projeto e chave, que o MCP não tem.
- PR-002: a web e o MCP chamam o command registrado.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam um executor falso; nenhum teste da suíte abre SSH
  nem depende do Ansible instalado.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.
- PR-007: o projeto do Ansible pertence ao operador: nada muda sem plano, e
  ele funciona sem o SetupVibe.

### 5. Histórias de usuário

#### US-001 — Ver e organizar as máquinas (P1)

Como operador, quero cadastrar meu projeto e ver e editar as máquinas de
cada ambiente, para não mexer em YAML à mão.

**Por que P1**: tudo o mais depende do projeto e das máquinas.
**Teste independente**: cadastrar um projeto existente, acrescentar uma
máquina e ver os comentários do arquivo intactos.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-002 — Cuidar dos segredos sem esforço (P1)

Como operador, quero criar e trocar uma senha por ambiente sem digitar a
chave do Vault, e descobrir o que está aberto, para parar de deixar senha no
repositório.

**Por que P1**: é o centro do pedido.
**Teste independente**: criar um segredo num ambiente com chave cadastrada e
ver o Ansible real usá-lo.
**Requisitos**: FR-002, FR-004, FR-005, FR-006, FR-007, FR-010, FR-011, NFR-001, NFR-002, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o Ansible na API, no MCP, na web e na TUI, para operar
de onde estiver e com ajuda de um agente que não vê as senhas.

**Por que P1**: é o pedido literal e a regra do projeto.
**Teste independente**: um agente pelo MCP gera um segredo que falta e
nenhuma resposta traz o valor.
**Requisitos**: FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, NFR-004

