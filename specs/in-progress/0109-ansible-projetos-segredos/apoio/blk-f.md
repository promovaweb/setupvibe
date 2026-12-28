#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/ansible` | lista de projetos, cadastrar e criar |
| `/ansible/:project` | página do projeto, com o ambiente e as abas Máquinas, Segredos, Chaves e Diagnóstico |
| Aba Ansible (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

`/ansible` → projeto → ambiente → Máquinas → Nova máquina → diferença do
arquivo → confirmação → a lista mostra a máquina. Projeto → Segredos → Novo
segredo → digitar ou gerar → resultado sem valor. Segredos → Procurar senhas
abertas → achado → Proteger → plano → confirmação. Projeto → Chaves → Gerar
→ guardar a cópia. Na TUI: menu → Ansible → projeto → parte → ação → plano →
confirmação → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Ansible — **Destino**:
  `/ansible`, nas edições remote, macos, wsl, omarchy, linux e server.
- **Menu**: abas da página do projeto — **Rótulo**: Máquinas, Segredos,
  Chaves e Diagnóstico — **Destino**: a aba, com o ambiente na URL.
- **Menu**: Home e abas da TUI — **Rótulo**: Ansible — **Destino**: aba
  Ansible.

#### Formulários e ações

- Projeto: a pasta e o nome; ou criar, com a pasta e os ambientes.
- Máquina: nome, endereço, usuário, porta e grupos. Grupo: nome e grupo pai.
  Variável: nome, valor e escopo; nome que parece segredo leva ao formulário
  de segredo.
- Segredo: nome, escopo (ambiente, grupo ou máquina), uso (geral, sudo ou
  SSH) e a origem: digitar num campo escondido ou gerar com o tamanho.
- Chave: gerar, cadastrar a existente, exportar com frase, importar, trocar
  e remover, as duas últimas com o nome do ambiente digitado.
- Toda escrita mostra a diferença do arquivo antes de confirmar; no cofre, a
  diferença mostra só os nomes.

#### Composição e disposição

A página do projeto tem o `PageHeader` com o caminho e o seletor de
ambiente, e as abas. Máquinas: os grupos em árvore à esquerda e a tabela das
máquinas em largura total. Segredos: um resumo (quantos, quantos faltam,
senhas abertas achadas) e a tabela. Chaves: um cartão por ambiente com o
estado e as ações. Diagnóstico: a lista de conferências com a solução. Em
390 px, a árvore vira um seletor e as tabelas viram cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, campos) e os padrões do módulo Proxmox (`usePlannedForm`, o
campo de nome digitado, `Meta`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem projeto, sem máquina, sem segredo), erro com tentar
de novo, Ansible ausente com o command de instalação, pasta que sumiu, chave
ausente, chave errada, plano, plano recusado, arquivo mudado por fora,
executando com andamento por máquina, falha parcial e resultado. Estado com
símbolo, cor e palavra. Campo de valor é do tipo escondido, sem
preenchimento automático e com rótulo próprio. A árvore, as abas e as
tabelas funcionam por teclado, e o resultado de uma ação é anunciado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na página `/ansible` — Tarefa: T039
- **consultar**: a linha inteira do projeto é link por mouse e teclado para a página dele — Tarefa: T039
- **criar**: ação de criação que abre o formulário de projeto ou de máquina — Tarefa: T040
- **editar**: ação de edição que abre o formulário com o valor atual e a diferença do arquivo — Tarefa: T040
- **apagar**: ação independente de apagar, com a consequência dita e a confirmação — Tarefa: T040

