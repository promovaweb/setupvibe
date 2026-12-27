### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0100 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.114`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha ou segredo de token vazando em plano, registro ou histórico → cada
  um só entra ou sai pelo caminho próprio, e cada superfície tem teste que
  procura o valor em toda a saída e em todo arquivo gravado.
- O SetupVibe tirar o próprio acesso → o usuário e o token da conexão são
  marcados na leitura e protegidos na escrita, e o MCP não tem como passar
  por cima.
- Permissão dada no caminho errado abre mais do que devia → o plano mostra
  o caminho, o papel com os privilégios e a propagação antes de gravar.
- Campo ou privilégio diferente da documentação → o lote 1 confere nos
  fontes públicos e registra o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` em `/access` para ler tudo,
  `User.Modify` para usuários, grupos e tokens, `Permissions.Modify` para
  permissões e `Sys.Modify` em `/access` para papéis (reservados a quem
  administra). A lista vem da documentação e não foi conferida num
  servidor; os lotes 1 e 5 conferem nos fontes públicos.
- Um token pode criar e remover tokens do próprio usuário e, com
  `User.Modify`, de outros; o lote 1 confere a regra.

### 17. Decisões

- **DEC-001**: esta spec cobre usuários, grupos, papéis, tokens e
  permissões; realms, dois fatores e pools ficam fora; cluster, firewall e
  SDN vão para as seguintes.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha de usuário entra por `--password-stdin` ou
  `--password-env` na CLI, por rota própria na API e na web, e por campo
  escondido na TUI. O segredo de um token novo sai uma vez: no terminal, na
  resposta da rota própria (com sessão), na tela da web e da TUI; ou, com
  `--save-connection`, vai direto ao cofre e não é mostrado. A rota de
  operações e o MCP não criam token nem definem senha.
- **DEC-004**: o usuário e o token da conexão em uso não são removidos nem
  desligados; `root@pam` não é removido; tirar uma permissão que alcança o
  acesso da conexão pede `--allow-self` (um toggle na web, um nome digitado
  na TUI), que o MCP não tem.
- **DEC-005**: papéis que vêm com o Proxmox são só para leitura; papel em
  uso não é removido.
- **DEC-008**: a troca de senha de um usuário existente fica fora. O
  Proxmox não aceita `PUT /access/password` por token de API (achado do
  lote 1 nos fontes), e a conexão local só passaria a senha como argumento.
  `user set` com opção de senha é recusado antes do envio e indica
  `pveum passwd <usuário>` no nó. Criar usuário já com senha segue valendo.
- **DEC-006**: os commands ficam sob `proxmox access`, em cinco grupos
  (`user`, `group`, `role`, `token`, `acl`) mais `permissions`. No MCP há
  duas tools: `proxmox_access` (leitura, com `resource`) e
  `proxmox_access_action` (as escritas sem segredo, com `resource` e
  `action`).
- **DEC-007**: na web o acesso fica numa seção da página do Proxmox, com
  abas, sem rota nova.
