// Gera a spec 0109 do SetupVibe (Ansible: projetos, máquinas e segredos) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  pr: "shared/tests/ansible-projects.test.ts",
  inv: "shared/tests/ansible-inventory.test.ts",
  con: "shared/tests/ansible-connect.test.ts",
  sec: "shared/tests/ansible-secrets.test.ts",
  key: "shared/tests/ansible-keys.test.ts",
  api: "shared/tests/ansible-api.test.ts",
  mcp: "shared/tests/ansible-mcp.test.ts",
  web: "web/tests/modules/ansible.test.tsx",
  tui: "shared/tests/tui-ansible.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Cadastrar e listar projetos", "US-001, FR-001", "pr", `Feature: Projetos

  Scenario: cadastrar uma pasta existente
    When o operador roda "ansible project add ~/infra --name infra"
    Then o projeto fica cadastrado com o caminho real, e nenhum arquivo da pasta muda

  Scenario: o que ele reconhece
    Then "ansible project show infra --json" traz o ansible.cfg, os ambientes, os playbooks, as roles e as collections pedidas

  Scenario: lista
    Then "ansible project list" traz cada projeto com o caminho, os ambientes e se a pasta ainda existe

  Scenario: tirar do cadastro
    When o operador roda "ansible project remove infra --yes"
    Then o cadastro some e a pasta fica intacta`],
  ["Criar um projeto novo", "US-001, FR-001, NFR-003", "pr", `Feature: Projeto novo

  Scenario: plano
    When o operador roda "ansible project init ~/infra --env producao --env teste --dry-run"
    Then o plano lista cada pasta e arquivo que será criado, e nada é escrito

  Scenario: criação
    When o operador confirma com "--yes"
    Then nascem o ansible.cfg, um inventário por ambiente com hosts.yml e group_vars/all/vars.yml, a pasta playbooks e o .gitignore

  Scenario: pasta com conteúdo
    Then um arquivo que já existe nunca é sobrescrito, e o command recusa dizendo qual`],
  ["Projetos: pedidos recusados", "US-001, FR-001, NFR-001", "pr", `Feature: Erros de projeto

  Scenario Outline: recusa
    When o operador roda "ansible <opções>"
    Then o command falha com <motivo> e nada é gravado

    Examples:
      | opções                             | motivo                                     |
      | project add /nao/existe            | a pasta não existe                         |
      | project add ~/vazia                | a pasta não parece um projeto do Ansible   |
      | project add ~/infra --name infra   | o nome já está em uso                      |
      | project show nada                  | o projeto não existe, com os que existem   |

  Scenario: Ansible ausente
    Given o Ansible não está instalado
    Then os commands que precisam dele dizem isso e o command de instalação da edição`],
  ["Ver máquinas, grupos e variáveis", "US-001, FR-002", "inv", `Feature: Leitura do inventário

  Scenario: ambientes
    When o operador roda "ansible inventory show infra --env producao --json"
    Then a saída traz os grupos em árvore e cada máquina com os grupos, o endereço, o usuário e a porta

  Scenario: máquina
    When o operador roda "ansible host show web-01 --project infra --env producao"
    Then a saída traz as variáveis efetivas, cada uma com o arquivo de onde veio

  Scenario: inventário dinâmico
    Given o inventário é um script ou um plugin
    Then as máquinas aparecem, marcadas como só leitura`],
  ["O inventário nunca mostra um segredo", "US-001, US-002, FR-002, NFR-002", "inv", `Feature: Máscara

  Scenario: variável do cofre
    Given "vault_db_password" está num arquivo cifrado
    Then toda leitura do inventário mostra o nome dela e a palavra que indica segredo, nunca o valor

  Scenario: valor repetido
    Given outra variável em texto aberto tem o mesmo valor do segredo
    Then esse valor também sai mascarado

  Scenario: valor cifrado dentro da linha
    Given uma variável usa "!vault" no meio de um arquivo aberto
    Then ela é tratada como segredo

  Scenario: sem a chave
    Given a chave do ambiente não está cadastrada
    Then a leitura mostra as máquinas e os nomes dos segredos, e diz que falta a chave`],
  ["Editar máquinas, grupos e variáveis", "US-001, FR-003, NFR-003", "inv", `Feature: Escrita no inventário

  Scenario: acrescentar uma máquina
    When o operador roda "ansible host add web-02 --address 10.0.0.12 --group web --project infra --env producao --yes"
    Then hosts.yml ganha a máquina no grupo, e os comentários e a ordem do arquivo continuam iguais

  Scenario: variável
    When o operador roda "ansible var set http_port 8080 --group web ... --yes"
    Then o valor entra em group_vars do grupo

  Scenario: plano
    Then "--dry-run" mostra a diferença do arquivo, linha por linha, e nada muda

  Scenario: arquivo no formato INI
    Then um inventário INI é lido e editado sem virar YAML`],
  ["Inventário: pedidos recusados", "US-001, FR-003, NFR-001, NFR-003", "inv", `Feature: Erros de inventário

  Scenario Outline: recusa
    When o operador roda "ansible <opções> --yes"
    Then o command falha com <motivo> e o arquivo fica igual

    Examples:
      | opções                              | motivo                                         |
      | host add web-01 --address 10.0.0.1  | a máquina já existe                            |
      | host add "web 01"                   | o nome é inválido                              |
      | host remove nada                    | a máquina não existe                           |
      | group remove web                    | o grupo tem máquinas, com a lista delas        |
      | var set db_password abc             | o nome parece segredo: usar "ansible secret set" |

  Scenario: arquivo mudou no meio
    Given o arquivo foi alterado por fora depois do plano
    Then a escrita é recusada e nada se perde

  Scenario: resultado inválido
    Given o arquivo editado não passa no ansible-inventory
    Then o arquivo anterior volta e o erro do Ansible aparece`],
  ["Testar a conexão", "US-001, FR-004", "con", `Feature: Ping

  Scenario: resultado por máquina
    When o operador roda "ansible ping --project infra --env producao --json"
    Then a saída traz cada máquina com alcançada, recusada ou fora do ar, o tempo e o motivo

  Scenario: seleção
    Then "--limit web" age só no grupo ou nas máquinas pedidas

  Scenario: falha parcial
    Then uma máquina fora do ar não esconde o resultado das outras, e o command termina com erro`],
  ["Dados das máquinas e diagnóstico", "US-001, FR-004, NFR-001", "con", `Feature: Fatos e doctor

  Scenario: fatos
    When o operador roda "ansible facts web-01 --project infra --env producao --json"
    Then a saída traz sistema, versão, processador, memória, discos, endereços e a versão do Python

  Scenario: diagnóstico
    When o operador roda "ansible doctor infra"
    Then a saída confere a versão do Ansible, o ansible.cfg, os ambientes, as chaves que faltam e as collections que faltam, cada item com a solução

  Scenario: identidade do servidor
    Given a identidade SSH da máquina mudou
    Then o command recusa, explica e não a aceita sozinho`],
  ["Execução do Ansible sem vazamento", "US-001, US-002, FR-004, NFR-002", "con", `Feature: Processo do Ansible

  Scenario: chave
    When o SetupVibe chama o Ansible num ambiente com chave cadastrada
    Then a chave é entregue por um programa cliente, e não aparece na linha de comando, no ambiente do processo nem em arquivo

  Scenario: saída
    Then a saída do Ansible passa pela máscara antes de ir para a tela, para o registro ou para a API

  Scenario: configuração do projeto
    Then o Ansible roda na pasta do projeto, com o ansible.cfg dela`],
  ["Criar, trocar e gerar segredos", "US-002, FR-005, NFR-002", "sec", `Feature: Segredos

  Scenario: valor por entrada padrão
    When o operador roda "ansible secret set db_password --project infra --env producao --value-stdin --yes"
    Then o valor entra cifrado em group_vars/all/vault.yml como "vault_db_password", e vars.yml ganha a referência a ele

  Scenario: gerar
    When o operador roda "ansible secret generate db_password --length 32 ... --yes"
    Then um valor aleatório é gravado, e a saída diz que foi gravado sem mostrar o valor

  Scenario: trocar um só
    Then os outros segredos do mesmo arquivo continuam com o mesmo valor

  Scenario: por grupo ou máquina
    Then "--group web" e "--host web-01" gravam no cofre do grupo ou da máquina`],
  ["Listar, ver e remover segredos", "US-002, FR-005, NFR-002", "sec", `Feature: Leitura dos segredos

  Scenario: lista
    When o operador roda "ansible secret list --project infra --env producao --json"
    Then a saída traz o nome, o escopo, o arquivo, os lugares que o usam e se falta em algum ambiente, sem valor

  Scenario: ver
    When o operador roda "ansible secret show db_password ... --reveal" num terminal
    Then o valor aparece só no terminal, e nunca no registro

  Scenario: remover um segredo em uso
    Then o command recusa com os lugares que o usam, salvo com "--allow-in-use"

  Scenario: acesso às máquinas
    Then "--as become" e "--as ssh" gravam a senha de sudo ou de SSH do escopo com o nome que o Ansible espera`],
  ["Achar e cifrar senhas abertas", "US-002, FR-006", "sec", `Feature: Procura

  Scenario: procura
    When o operador roda "ansible secret scan infra --json"
    Then a saída traz cada valor aberto suspeito com o arquivo, a linha, o nome e o motivo, com o valor mascarado

  Scenario: proteger
    When o operador roda "ansible secret protect db_password --file group_vars/all/vars.yml ... --yes"
    Then o valor vai para o cofre e o arquivo passa a citar a referência

  Scenario: já está no Git
    Then o resultado avisa quando o valor aberto já entrou no histórico do Git, e recomenda trocar a senha

  Scenario: sem falso alarme
    Then referência, valor já cifrado e exemplo vazio não aparecem`],
  ["Segredos: pedidos recusados", "US-002, FR-005, FR-006, NFR-001, NFR-002", "sec", `Feature: Erros de segredo

  Scenario Outline: recusa
    When o operador roda "ansible secret <opções> --yes"
    Then o command falha com <motivo> e nenhum arquivo muda

    Examples:
      | opções                         | motivo                                                |
      | set "nome ruim" --value-stdin  | o nome é inválido                                     |
      | set db_password                | falta a origem do valor, com as que existem           |
      | set db_password abc123         | valor por argumento não é aceito                      |
      | generate db_password           | o segredo já existe: pede "--replace"                 |
      | remove nada                    | o segredo não existe                                  |

  Scenario: sem a chave
    Then criar um segredo num ambiente sem chave diz como cadastrar ou gerar uma

  Scenario: chave errada
    Then o command diz que a chave não abre o arquivo, sem mostrar a chave`],
  ["Cadastrar, gerar e remover a chave", "US-002, FR-007, NFR-002", "key", `Feature: Chave do ambiente

  Scenario: gerar
    When o operador roda "ansible key generate --project infra --env producao --yes"
    Then uma chave aleatória entra no cofre do SetupVibe, e a saída pede uma cópia de segurança

  Scenario: cadastrar a que já existe
    When o operador roda "ansible key set ... --key-stdin"
    Then a chave só é aceita quando abre os arquivos cifrados do ambiente

  Scenario: estado
    Then "ansible key list" diz por ambiente se há chave, se ela abre os arquivos e se já foi exportada, sem mostrá-la

  Scenario: remover
    Then tirar a chave de um ambiente com arquivos cifrados pede o nome do ambiente digitado`],
  ["Trocar a chave", "US-002, FR-007, NFR-003", "key", `Feature: Troca da chave

  Scenario: troca
    When o operador roda "ansible key rotate --project infra --env producao --confirm-name producao"
    Then todos os arquivos cifrados do ambiente passam para a chave nova, e a antiga deixa de abri-los

  Scenario: cópia antes
    Then os arquivos cifrados com a chave antiga ficam numa cópia, e a saída diz onde

  Scenario: falha no meio
    Given um arquivo falha ao ser recifrado
    Then todos os arquivos e a chave voltam ao estado anterior

  Scenario: variável cifrada na linha
    Then valores com "!vault" no ambiente também são recifrados`],
  ["Exportar e importar a chave", "US-002, FR-007, NFR-001, NFR-002", "key", `Feature: Cópia da chave

  Scenario: exportar
    When o operador roda "ansible key export --project infra --env producao --out chave.svkey --passphrase-stdin"
    Then o arquivo sai cifrado pela frase, com permissão só do dono

  Scenario: importar
    When o operador importa o arquivo com a frase certa em outra máquina
    Then o ambiente passa a abrir os segredos

  Scenario: frase errada
    Then a importação é recusada e nada muda

  Scenario: dentro do projeto
    Then exportar para dentro de um repositório Git é recusado sem "--allow-in-repo"`],
  ["Leituras pela API", "US-003, FR-008, NFR-002", "api", `Feature: Leituras

  Scenario Outline: rota
    When o cliente lê GET /api/v1/ansible/<rota>
    Then a resposta traz a mesma leitura do command, sem nenhum valor de segredo

    Examples:
      | rota                          |
      | projects                      |
      | projects/infra                |
      | projects/infra/inventory      |
      | projects/infra/host           |
      | projects/infra/secrets        |
      | projects/infra/secrets/scan   |
      | projects/infra/keys           |
      | projects/infra/doctor         |

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Escritas pela API", "US-003, FR-008, NFR-002, NFR-003", "api", `Feature: Escritas

  Scenario: operações
    When o cliente envia as operações de projeto, máquina, grupo, variável, gerar e remover segredo, ping e fatos
    Then elas entram na fila com plano, andamento e resultado

  Scenario: valor de segredo
    When o cliente envia PUT .../secrets/:name com o valor no corpo e a sessão
    Then o valor vai só para o arquivo cifrado, e nenhuma resposta, registro ou operação o carrega

  Scenario: chave
    Then cadastrar a chave tem rota própria com sessão, e nenhuma rota devolve a chave nem o valor de um segredo`],
  ["API: erros", "US-003, FR-008, NFR-001", "api", `Feature: Erros

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                  | status | código           |
      | uma leitura sem sessão                  | 401    | session_required |
      | um projeto inexistente                  | 404    | not_found        |
      | uma operação com o valor de um segredo  | 400    | invalid_argument |
      | um caminho fora do projeto              | 400    | invalid_argument |

  Scenario: Ansible ausente
    Then a leitura que precisa dele responde com o motivo e o command de instalação`],
  ["Leituras no MCP", "US-003, FR-009, NFR-002, NFR-004", "mcp", `Feature: Ansible pelo MCP

  Scenario: tools
    When o cliente lista as tools numa edição com Ansible
    Then "ansible_projects" e "ansible_action" aparecem, por stdio e por HTTP, com a mesma resposta

  Scenario: recursos
    Then "projects", "project", "inventory", "host", "secrets", "secret_scan", "keys" e "doctor" respondem como os commands

  Scenario: nenhum valor
    Then nenhuma resposta do MCP traz o valor de um segredo nem uma chave, mesmo quando o Ansible os devolve`],
  ["MCP: ações com plano por padrão", "US-003, FR-009, NFR-003", "mcp", `Feature: Ações

  Scenario: plano por padrão
    When o cliente chama "ansible_action" para acrescentar uma máquina
    Then o resultado é o plano, e nada muda

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a máquina entra no inventário

  Scenario: gerar segredo
    When o agente pede para gerar um segredo que falta
    Then o segredo é gravado e a resposta não traz o valor`],
  ["MCP: o que não existe e paridade", "US-003, FR-009, NFR-001, NFR-002, NFR-004", "mcp", `Feature: Limites

  Scenario: fora do MCP
    Then definir ou mostrar um valor, cadastrar, trocar, exportar, importar ou remover chave, e remover segredo ou projeto são recusados com a indicação da CLI, da TUI ou da web

  Scenario: edição sem Ansible
    Then na edição windows as tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "ansible" nas seis edições e nas quatro superfícies`],
  ["Web: projetos e máquinas", "US-003, FR-002, FR-003, FR-010, NFR-003", "web", `Feature: Projetos na web

  Scenario: lista
    When o operador abre /ansible
    Then os projetos aparecem numa tabela com a coluna ID (o nome), o caminho, os ambientes e o estado das chaves

  Scenario: projeto
    When o operador abre um projeto
    Then as abas Máquinas, Segredos, Chaves e Diagnóstico aparecem, com o ambiente e a aba na URL

  Scenario: editar
    Then acrescentar e editar uma máquina mostram a diferença do arquivo antes de confirmar

  Scenario: testar conexão
    Then Testar conexão mostra o andamento e o resultado por máquina`],
  ["Web: segredos", "US-002, US-003, FR-006, FR-010, NFR-002", "web", `Feature: Segredos na web

  Scenario: lista
    Then cada segredo mostra o escopo, onde é usado e em que ambiente falta, sem valor

  Scenario: criar
    When o operador abre Novo segredo
    Then ele digita num campo escondido ou escolhe gerar, e o valor vai pela rota própria

  Scenario: senhas abertas
    Then a procura mostra os achados com o arquivo e a linha, e Proteger abre o plano

  Scenario: chave ausente
    Then o ambiente sem chave oferece gerar ou cadastrar`],
  ["Web: estados e proteções", "US-003, FR-010, NFR-001, NFR-002, NFR-003", "web", `Feature: Estados

  Scenario: estados
    Then as telas tratam carregando, vazio, erro com tentar de novo, Ansible ausente, pasta que sumiu, chave ausente, chave errada, plano, plano recusado, executando, falha parcial e resultado

  Scenario: chave
    Then trocar e remover a chave pedem o nome do ambiente digitado, e gerar uma chave pede para guardar a cópia

  Scenario: arquivo mudou
    Then a recusa por arquivo alterado por fora oferece ler de novo`],
  ["TUI: projetos e máquinas", "US-003, FR-011", "tui", `Feature: Aba Ansible da TUI

  Scenario: aba
    When o operador abre Ansible no menu
    Then a tela mostra os projetos e, no selecionado, os ambientes, os grupos e as máquinas

  Scenario: editar
    Then acrescentar, editar e remover máquina, grupo e variável seguem plano, confirmação e resultado

  Scenario: conexão
    Then testar conexão mostra o andamento e o estado de cada máquina`],
  ["TUI: segredos e chaves", "US-002, US-003, FR-011, NFR-002", "tui", `Feature: Segredos na TUI

  Scenario: lista
    Then os segredos aparecem com o escopo, o uso e o que falta, sem valor

  Scenario: valor escondido
    Then criar um segredo usa um campo escondido, e o valor não aparece no quadro nem no registro

  Scenario: chaves
    Then gerar, cadastrar, trocar, exportar e importar a chave têm formulário, e trocar pede o nome digitado`],
  ["TUI: teclas, estados e paridade", "US-003, FR-011, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas

  Scenario: barra e ajuda
    Then as teclas aparecem na barra de chips e na ajuda, e o mouse espelha o teclado

  Scenario: paridade
    Then os commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a aba trata Ansible ausente, sem projeto, chave ausente, erro e falha parcial

  Scenario: quadros
    Then projetos, máquinas, segredos e chaves têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
