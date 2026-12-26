
const FR = {
  "FR-001": "`proxmox guest cloudinit <vmid>` deve mostrar o cloud-init de uma VM: a unidade, o usuário, se há senha (`passwordSet`), as chaves públicas de SSH com tipo, comentário, impressão digital e o texto público de cada uma (`key`), a rede de cada placa, o servidor de nomes, o domínio de busca, a atualização de pacotes e os campos que mudaram depois da última imagem. O detalhe do guest passa a trazer `cloudInit` (nulo em contêiner).",
  "FR-002": "`proxmox guest cloudinit set <vmid>` deve gravar `--user`, `--ssh-key` (repetível, troca a lista) ou `--no-ssh-keys`, `--ip <placa>=<dhcp|endereço/tamanho[,gw=<gateway>]>` e `--ip6 <placa>=<auto|dhcp|endereço/tamanho[,gw=<gateway>]>` (repetíveis), `--nameserver`, `--searchdomain`, `--upgrade on|off` e `--clear-password`; valor vazio tira o campo. Mostra o plano com o valor atual e o novo, pede confirmação (`--yes` dispensa) e, quando a VM tem a unidade, regenera a imagem depois de gravar (`--no-regenerate` dispensa).",
  "FR-003": "`proxmox guest cloudinit drive <vmid>` deve criar a unidade de cloud-init com `--storage <armazenamento>` na posição de `--drive` (padrão: `ide2`, ou a próxima posição livre) ou removê-la com `--remove`, apagando o volume dela. Mostra o plano, pede confirmação e espera a tarefa.",
  "FR-004": "`proxmox guest cloudinit regenerate <vmid>` deve gerar de novo a imagem do cloud-init, com plano e confirmação, e `proxmox guest cloudinit dump <vmid> --type user|network|meta` deve mostrar a configuração que a VM recebe, com a senha mascarada.",
  "FR-005": "A API do serviço deve aceitar `proxmox guest cloudinit set`, `drive` e `regenerate` em `POST /api/v1/operations`, trazer `cloudInit` no detalhe do guest, servir `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_guest_cloudinit` (leitura, com `dump` opcional) e `proxmox_guest_cloudinit_action` (ações `set`, `drive` e `regenerate`), por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.",
  "FR-007": "A web deve mostrar a seção Cloud-init no detalhe da VM, com Editar, Adicionar unidade, Remover unidade, Regenerar imagem e Ver configuração, cada escrita com plano, progresso e resultado.",
  "FR-008": "A aba Proxmox da TUI deve oferecer a leitura e a edição do cloud-init, a unidade, a regeneração e a configuração gerada, com escolha em lista, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, placa, endereço, chave, armazenamento e posição são conferidos antes de escrever.",
  "NFR-002": "a senha do cloud-init nunca entra nem sai: nenhuma superfície aceita senha, a leitura traz só `passwordSet` e a configuração gerada sai com a senha mascarada, também no registro de operações.",
  "NFR-003": "paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.",
};
