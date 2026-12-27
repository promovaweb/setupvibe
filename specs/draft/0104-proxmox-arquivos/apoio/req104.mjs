
const FR = {
  "FR-001": "`proxmox image list` (com o tipo `disk`), `image targets`, `proxmox snippet list` e `show` e `proxmox guest cloudinit` devem ler as imagens de disco, os armazenamentos que aceitam cada envio, os arquivos de cloud-init com quem os usa, o conteúdo mascarado e os arquivos próprios de cada máquina.",
  "FR-002": "`proxmox image upload`, `image download --kind disk` e `image remove` devem enviar um arquivo do computador em fluxo, baixar uma imagem de disco pela URL e remover uma imagem, com o tipo pela extensão, a soma de verificação, a validação antes do envio e o progresso.",
  "FR-003": "`proxmox image template` deve criar um modelo de máquina a partir de uma imagem de disco num command só: criar a máquina, importar o disco, pôr a unidade de cloud-init, o console serial e a ordem de boot, aumentar o disco quando pedido e converter em modelo, com o plano dos passos e o resultado de cada um.",
  "FR-004": "`proxmox snippet write` e `remove` e as opções `--custom-user`, `--custom-network`, `--custom-meta` e `--custom-vendor` de `proxmox guest cloudinit set` devem gravar e remover arquivos de cloud-init e apontar a máquina para eles, com valor atual e novo no plano e as recusas de arquivo que já existe ou que está em uso.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{images,image-targets,snippets,snippets/content}`, receber o envio em fluxo em `POST /images/upload` e o conteúdo de um snippet em `PUT /snippets/content`, aceitar as outras escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_files` (leitura) e `proxmox_files_action` (envio por caminho, imagem de disco por URL, modelo, snippet por caminho, remoções e arquivos próprios da máquina, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem conteúdo de arquivo.",
  "FR-007": "A web deve mostrar as imagens de disco, o envio com progresso e o formulário de modelo na seção de imagens, a seção Arquivos de cloud-init com lista, detalhe, escrita e remoção, e os arquivos próprios no cloud-init da máquina.",
  "FR-008": "A aba Proxmox da TUI deve ter as imagens de disco, o envio, o formulário de modelo e a tela dos arquivos de cloud-init, cada ação com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o arquivo, o volume, o armazenamento ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "o conteúdo de um arquivo de cloud-init não passa por corpo de operação nem pelo contexto de um agente, não aparece em plano, registro nem histórico, e a leitura mascara os valores de senha.",
  "NFR-003": "um envio não carrega o arquivo na memória nem o grava em disco no caminho; não sobrescreve um arquivo nem remove um arquivo em uso sem a confirmação a mais, que o MCP não tem; e um passo que falha na criação do modelo diz o que ficou feito.",
  "NFR-004": "paridade: o teste de paridade cobre os commands novos de imagem e de snippet nas quatro edições e nas quatro superfícies.",
};
