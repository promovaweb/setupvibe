const FR = {
  "FR-001": "`proxmox guest media <vmid>` deve trocar a mídia do leitor de CD de uma VM com `--iso <volume>` ou esvaziá-lo com `--eject`, no leitor de `--drive` (padrão: o primeiro leitor da VM; sem leitor, cria `ide2`). Mostra o plano com a mídia atual e a nova, pede confirmação (`--yes` dispensa) e confere que a ISO existe no nó da VM.",
  "FR-002": "`proxmox guest boot <vmid>` deve mostrar a ordem de boot de uma VM e os dispositivos que podem entrar nela e, com `--order <lista>`, gravar a ordem nova, com plano e confirmação. O detalhe do guest passa a trazer `bootOrder`.",
  "FR-003": "`proxmox guest disk move <vmid> --disk <disco> --storage <destino>` deve mover um disco de VM ou um volume de contêiner para outro armazenamento do mesmo nó, com `--delete-source` e, em VM, `--format raw|qcow2|vmdk`. Mostra o plano, espera a tarefa (`--timeout`, 3600 s) e devolve o volume novo.",
  "FR-004": "`proxmox backup job run <id>` deve rodar agora um agendamento de backup: um backup por nó com as máquinas do agendamento que estão nele, com o armazenamento, o modo, a compressão, o modelo de anotação e a retenção do agendamento. Aceita `--node`, mostra o plano por nó, espera as tarefas (`--timeout`, 14400 s) e devolve o resultado de cada nó.",
  "FR-005": "A API do serviço deve aceitar os quatro commands novos em `POST /api/v1/operations`, trazer `bootOrder` no detalhe do guest e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_guest_media` e `proxmox_guest_boot`, a ação `move` em `proxmox_guest_disk` e a ação `run` em `proxmox_backup_job_action`, por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.",
  "FR-007": "A web deve oferecer, no detalhe da VM, Trocar mídia e Ordem de boot; em cada disco, Mover; e, em cada agendamento, Rodar agora, cada ação com plano, progresso e resultado.",
  "FR-008": "A aba Proxmox da TUI deve oferecer a troca de mídia, a ordem de boot, a mudança de armazenamento de um disco e a execução de um agendamento, com escolha em lista, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, leitor, ISO, dispositivo, disco, armazenamento, agendamento e nó são conferidos antes de escrever.",
  "NFR-002": "operação que o Proxmox executa como tarefa é esperada até o fim, com progresso; falha e prazo trazem a mensagem do Proxmox e o UPID.",
  "NFR-003": "paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.",
};
