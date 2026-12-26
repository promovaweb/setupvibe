#### Erros e casos-limite

- VM sem leitor de CD: a troca de mídia cria `ide2`; se `ide2` estiver
  ocupado por um disco, o command pede `--drive`.
- VM ligada: a mídia troca a quente; a ordem de boot vale no próximo
  início, e o plano avisa.
- Ordem de boot sem nenhum disco: aceita, com aviso de que a VM pode não
  iniciar.
- Disco movido sem `--delete-source`: o volume antigo fica como disco sem
  uso e continua ocupando espaço; o plano diz isso.
- Contêiner ligado: o Proxmox recusa a mudança de volume; o command
  recusa antes de enviar e pede para desligar.
- Agendamento com máquinas em vários nós: um backup por nó, em sequência;
  a falha de um não impede os outros e o command termina com falha.
- Nó offline: as máquinas dele ficam de fora, com aviso no plano.
- Token sem `VM.Config.CDROM`, `VM.Config.Options`, `VM.Config.Disk`,
  `Datastore.AllocateSpace`, `VM.Backup` ou `Datastore.Allocate`: a ação
  falha com a permissão que falta.

