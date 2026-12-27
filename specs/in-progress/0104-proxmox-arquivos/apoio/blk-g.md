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

- Specs 0090 a 0103 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.117`.
- Proxmox VE 8 ou superior para o uso real; o conteúdo `import` existe a
  partir do 8.2.

#### Riscos

- Arquivo grande carregado na memória ou gravado em disco no caminho → o
  envio é em fluxo de ponta a ponta, com teste que confere que o corpo não
  é materializado.
- Conteúdo de snippet com senha vazando → só entra pela rota própria e por
  caminho de arquivo, mascarado na leitura, e cada superfície tem teste que
  procura o valor em toda a saída e em todo arquivo gravado.
- Sobrescrever ou apagar um arquivo que uma máquina usa → recusa com a
  lista das máquinas e confirmação a mais, que o MCP não tem.
- Modelo criado pela metade → o resultado diz o passo que falhou e o que
  ficou feito.
- Campo ou rota diferente da documentação (`import-from`, `upload` por
  token, o `pvesh` local sem multipart) → o lote 1 confere nos fontes e
  registra; o que não der sai do escopo com o motivo, como a DEC-008 da
  spec 0103.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Datastore.AllocateTemplate` no armazenamento para
  enviar, `Datastore.Allocate` para remover e para ver os snippets, `VM.Allocate` e
  `Datastore.AllocateSpace` para o modelo e `VM.Config.Cloudinit` para os
  arquivos próprios. A lista vem da documentação; os lotes 1 e 5 conferem
  nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre o envio de arquivo, a imagem de disco, o
  modelo a partir de imagem e os arquivos de cloud-init; OVA, OVF,
  conversão de formato e envio de backups ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: escrever, ler o conteúdo e remover snippets valem pela
  conexão local, no arquivo do armazenamento de pasta; por token, o command
  lista, recusa o resto antes de qualquer requisição e mostra o caminho no
  nó. Se o lote 1 achar nos fontes uma rota que sirva a um token, usa-a e
  registra.
- **DEC-004**: o conteúdo de um snippet é tratado como segredo possível:
  entra por caminho de arquivo na CLI e na TUI, por rota própria com sessão
  na API e na web, nunca pela rota de operações nem pelo MCP; a leitura
  mascara os valores de senha, e `--reveal` só existe na CLI, num terminal.
- **DEC-005**: sobrescrever um arquivo (`--overwrite`) e remover um snippet
  em uso (`--force`) pedem a confirmação a mais e não existem no MCP.
- **DEC-006**: os commands ficam sob `proxmox image` (`list` com `disk`,
  `targets`, `upload`, `download --kind disk`, `template`, `remove`) e
  `proxmox snippet` (`list`, `show`, `write`, `remove`), mais quatro opções
  em `proxmox guest cloudinit set`. No MCP há duas tools: `proxmox_files`
  (leitura, com `resource`) e `proxmox_files_action` (com `resource` e
  `action`).
- **DEC-007**: na web as imagens de disco entram na seção de imagens que já
  existe e os arquivos de cloud-init ganham uma seção, sem rota nova.
- **DEC-008**: o envio pela conexão local copia o arquivo para a pasta do
  armazenamento quando ele é de pasta; quando não é, recusa com o motivo.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-storage` e
  do `qemu-server`): a API apaga um snippet, então `snippet remove` vale
  também por token; ler e gravar o conteúdo seguem só pela conexão local.
  `image remove` de imagem de disco usa `--confirm <volume>`, como as
  outras imagens. O `upload` do Proxmox exige o tamanho do arquivo,
  substitui sem avisar e grava antes em `/var/tmp` do nó: o SetupVibe
  envia o tamanho, confere se o arquivo já existe antes de enviar e recusa
  o que não cabe no espaço livre. O `cicustom` vai por `POST /config`,
  que devolve tarefa. Um `.img` enviado como disco ganha a extensão do
  formato real, porque o conteúdo `import` não aceita `.img`. OVA e OVF
  não entram na lista de discos. Na leitura, `custom` do cloud-init vira
  um objeto por parte. A lista de snippets pede `Datastore.Allocate`: sem
  ele o Proxmox os omite sem erro, e a leitura avisa.
