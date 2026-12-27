## O que documentar (spec 0104, já implementado)

Leia `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os commands novos de `proxmox image` (`targets`, `upload <file>`,
  `template <volume>`) e o grupo `proxmox snippet` (`list`, `show`, `write`,
  `remove`), `--kind disk` em `image list` e `image download`, e as opções
  `--custom-user`, `--custom-network`, `--custom-meta` e `--custom-vendor`
  de `guest cloudinit set`, nas edições `remote`, `omarchy`, `linux` e
  `server`, com todas as opções e os padrões de cada uma, tirados da ajuda
  real do binário (`--help` de cada command);
- o que é cada coisa, em uma frase: imagem de disco e imagem de nuvem, o
  conteúdo `import` de um armazenamento, modelo de máquina, arquivo próprio
  de cloud-init (snippet) e as quatro partes (`user`, `network`, `meta`,
  `vendor`);
- o envio: vai em fluxo, sem carregar o arquivo na memória; o tipo sai da
  extensão; um `.img` de disco ganha a extensão do formato real; o plano
  confere o espaço livre e se o arquivo já existe (o Proxmox substituiria
  sem avisar); `--overwrite`; a soma de verificação; o progresso; o
  cancelamento; pela conexão local o arquivo é copiado no nó, e o que o
  sudoers precisa permitir sem root (relatório do lote 2);
- `image template`: os passos (máquina, disco importado, unidade de
  cloud-init, console serial, tamanho, conversão em modelo), o que acontece
  quando para no meio e como terminar ou apagar; como criar uma máquina a
  partir do modelo com os commands que já existem;
- os arquivos de cloud-init: conteúdo é segredo possível. Ler e gravar só
  pela conexão local (a API do Proxmox não lê nem grava o conteúdo); remover
  vale por token; a leitura vem mascarada e a máscara tem limite (um segredo
  solto num comando do arquivo aparece); `--reveal` só na CLI em terminal;
  o arquivo é gravado com modo 0600; limite de 1 MiB; a parte `user`
  substitui o usuário, a senha e as chaves gerados; arquivo em uso só sai
  com `--force`;
- os privilégios (tabela do relatório do lote 1), com destaque para
  `Datastore.Allocate`: sem ele a lista de snippets vem vazia sem erro;
- a API: as leituras `images` (com `disk`), `image-targets`, `snippets` e
  `snippets/content`, `POST /images/upload` (corpo binário, parâmetros na
  consulta, `size` com `dry_run`, 411, 413, 415) e `PUT /snippets/content`
  (só com sessão), e as operações novas da rota de operações;
- o MCP: `proxmox_files` e `proxmox_files_action` (95 tools), com `dry_run`
  verdadeiro por padrão e `confirm: true`; envia e grava a partir de um
  caminho absoluto na máquina do SetupVibe, nunca de um campo de conteúdo;
  não lê conteúdo de snippet; não tem `overwrite`, `force` nem `reveal`;
- a web: imagens de disco na seção de imagens, Enviar com progresso e
  cancelar, Criar modelo, a seção Arquivos de cloud-init e os arquivos
  próprios no cloud-init da máquina;
- a TUI: as teclas novas (relatório do lote 4), as ações na tela das
  imagens e a tela dos arquivos de cloud-init;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: baixar ou enviar uma imagem de nuvem do Debian, criar o
modelo, gravar um `base-user.yaml`, clonar uma máquina do modelo e apontar o
cloud-init para o arquivo.

