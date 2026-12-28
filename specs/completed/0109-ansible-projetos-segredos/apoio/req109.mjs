
const FR = {
  "FR-001": "`ansible project add`, `init`, `list`, `show` e `remove` devem cadastrar uma pasta existente sem mudá-la, criar um projeto novo com ambientes separados, reconhecer o que há em cada um e tirar do cadastro sem apagar arquivos.",
  "FR-002": "`ansible inventory show` e `ansible host show` devem ler os ambientes, os grupos, as máquinas e as variáveis efetivas com o arquivo de origem, em inventários YAML, INI e dinâmicos.",
  "FR-003": "`ansible host add`, `set` e `remove`, `ansible group add` e `remove` e `ansible var set` e `remove` devem editar os arquivos do projeto, preservando comentários, ordem e formato.",
  "FR-004": "`ansible ping`, `ansible facts` e `ansible doctor` devem testar a conexão por máquina, ler os dados das máquinas e diagnosticar o projeto, chamando o Ansible instalado na pasta do projeto.",
  "FR-005": "`ansible secret list`, `show`, `set`, `generate` e `remove` devem cuidar de cada segredo por ambiente, grupo ou máquina em arquivos do Ansible Vault, inclusive as senhas de sudo e de SSH.",
  "FR-006": "`ansible secret scan` e `protect` devem achar senhas em texto aberto nos arquivos do projeto e movê-las para o cofre do ambiente.",
  "FR-007": "`ansible key list`, `set`, `generate`, `rotate`, `export`, `import` e `remove` devem cuidar da chave de cada ambiente no cofre do SetupVibe e entregá-la ao Ansible por um programa cliente.",
  "FR-008": "A API do serviço deve ler os projetos, o inventário, os segredos sem valor, a procura, as chaves sem valor e o diagnóstico, aceitar as escritas como operações, receber valor de segredo e chave só em rotas próprias com sessão, e descrever tudo no OpenAPI.",
  "FR-009": "O MCP deve registrar `ansible_projects` (leitura) e `ansible_action` (projeto, máquina, grupo, variável, gerar e proteger segredo, ping e fatos, com plano por padrão e confirmação), por stdio e HTTP.",
  "FR-010": "A web deve ter o módulo Ansible, com a lista de projetos e a página do projeto com máquinas, segredos, chaves e diagnóstico.",
  "FR-011": "A TUI deve ter a aba Ansible com os mesmos dados e ações, cada ação com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e a solução, e nenhum arquivo alterado, quando o projeto, o ambiente, a máquina, o segredo ou um valor não existe ou é inválido, falta a chave ou falta o Ansible.",
  "NFR-002": "o valor de um segredo e a chave de um ambiente nunca aparecem em argumento, em variável de ambiente do processo, em corpo de operação, em registro, em resposta da API nem no MCP; a saída do Ansible passa pela máscara; só a CLI, com `--reveal` e num terminal, mostra um valor.",
  "NFR-003": "toda escrita tem plano com a diferença, é atômica, confere se o arquivo mudou por fora e volta ao estado anterior se falhar; trocar e remover chave pedem o nome digitado.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `ansible` nas edições remote, macos, wsl, omarchy, linux e server e nas quatro superfícies.",
};
