# Especificação integrada: Proxmox VE: administração do nó

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0106 |
| Slug | 0106-proxmox-no |
| Status | Implementing |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0105 com a administração do próprio nó: um módulo de lógica novo, uns vinte commands, dez rotas de leitura, as operações de escrita, duas tools no MCP, uma página nova na web com três diálogos, mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Parar um serviço, reiniciar um nó ou perder o quórum derruba a conexão ou o cluster, e os registros do sistema podem trazer segredo. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqvy |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (página do nó na web e a tela do nó na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0105 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos, acesso, firewall, cluster, imagens e discos físicos do
Proxmox. O nó em si continua uma caixa fechada: o operador vê o nome, o
estado e o uso, mas não sabe se há atualização pendente, se um serviço
caiu, quando o certificado vence, o que o registro do sistema diz nem por
que uma tarefa falhou, e para reiniciar o nó precisa da interface do
Proxmox ou do terminal. O Luiz pediu em 23/12/2026 o "suport total para
manipulação do proxmox tanto por api quando local" e "tudo que for
possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê o estado completo de cada nó, age sobre os serviços, mantém a
lista de pacotes em dia, ajusta DNS e fuso, acompanha certificados,
registros e tarefas, e reinicia ou desliga o nó, pela CLI, pela API, pelo
MCP, pela web e pela TUI, sem derrubar a própria conexão nem o cluster por
engano.

#### Métricas de sucesso

- Uma tarefa que falhou é encontrada e lida, com o registro, sem abrir a
  interface do Proxmox.
- Um nó com atualização pendente, serviço parado ou certificado perto de
  vencer aparece marcado, com símbolo, cor e palavra.
- Nenhuma superfície para um serviço essencial, e um agente pelo MCP não
  reinicia nem desliga um nó.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0105 em 27/12/2026:
  `shared/proxmox/resources.ts` lê os nós com estado e uso;
  `shared/proxmox/cluster.ts` lê o quórum (spec 0103);
  `shared/proxmox/console.ts` abre o console do nó (spec 0098, o único
  command de `proxmox node` até aqui); `shared/proxmox/actions.ts` acompanha
  tarefas. Não há leitura de serviços, de atualizações, de DNS, de hora, de
  certificados, de registros nem do histórico de tarefas, e não há energia
  do nó.
- As specs 0103 a 0105 mostraram que nem toda rota do Proxmox serve a um
  token e que os privilégios reais diferem da documentação; o lote 1
  confere nos fontes do `pve-manager` (`PVE/API2/Nodes.pm`, `Services.pm`,
  `APT.pm`, `Tasks.pm`, `Certificates.pm`).

#### Fontes e contexto consultados

- `specs/completed/0098-*` (console), `0103-proxmox-cluster/` e
  `0105-proxmox-discos/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /nodes/{node}/status`, `version`,
  `subscription` e `apt/repositories`; `GET .../services` e `POST
  .../services/{service}/{start,stop,restart,reload}`; `GET` e `POST
  .../apt/update`, `GET .../apt/changelog`; `GET` e `PUT .../dns` e
  `.../time`; `GET .../certificates/info`; `GET .../journal` e
  `.../syslog`; `GET .../tasks`, `.../tasks/{upid}/status` e
  `.../tasks/{upid}/log`; `POST .../status` com `command` `reboot` ou
  `shutdown`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: estado, serviços, atualizações (lista e guia), DNS, hora,
  certificados (leitura), registros, tarefas e energia ficam nesta spec.
  Instalar atualizações, ACME, assinatura, repositórios (mudar), hosts,
  relatório do sistema e ligar por rede ficam fora (DEC-001).
- Instalar atualizações: o Proxmox faz isso por um terminal interativo; o
  SetupVibe mostra o guia e o comando, e o console do nó da spec 0098
  executa (DEC-003).
- Agente: o MCP lê tudo, age sobre serviço não essencial, atualiza a lista
  e muda DNS e fuso, com plano por padrão; não tem energia nem serviço
  essencial (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- O estado detalhado do nó, a assinatura e os repositórios.
- Serviços: listar, iniciar, parar, reiniciar e recarregar.
- Atualizações: listar, atualizar a lista, ler as notas e o guia de
  instalação.
- DNS, hora e fuso: ler e mudar (o fuso e os servidores de nomes).
- Certificados: ler.
- Registros do sistema e tarefas do nó, com o registro de cada tarefa.
- Reiniciar e desligar o nó.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Instalar atualizações pelo SetupVibe e acompanhar o terminal do `apt`.
- Certificados: enviar um próprio, ACME e renovação.
- Assinatura: registrar a chave. Repositórios: ligar, desligar e trocar.
- Arquivo de hosts, relatório do sistema e ligar o nó pela rede.
- Parar e iniciar todas as máquinas do nó de uma vez.
- Acertar a hora à mão (o nó usa sincronização).

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção são a
  energia do nó e os serviços essenciais, que o MCP não tem. Os registros
  aparecem no MCP como últimas linhas com filtro de tempo.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. Registros do sistema podem trazer segredo e saem
  mascarados.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`, `systemctl` ou `apt`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o nó por dentro (P1)

Como operador, quero ver o estado completo do nó, os serviços, as
atualizações, os certificados, os registros e as tarefas, para saber o que
precisa de atenção.

**Por que P1**: sem a leitura, não há diagnóstico.
**Teste independente**: `node task list --errors --json` devolver as
tarefas com falha do nó.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Agir sobre o nó sem derrubá-lo por engano (P1)

Como operador, quero reiniciar um serviço, atualizar a lista de pacotes,
ajustar DNS e fuso e reiniciar o nó, sem cortar a minha própria conexão nem
o quórum do cluster sem saber.

**Por que P1**: é a ação que a spec entrega.
**Teste independente**: `node service stop pveproxy` recusar, e
`node power reboot` só enviar com o nome digitado.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o nó na API, no MCP, na web e na TUI, para operar de
onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_node` e `proxmox_node_action`
aparecem no MCP, a página do nó na web e a tela na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

