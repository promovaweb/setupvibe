#### Erros e casos-limite

- Senha escrita como valor de opção: recusada sem repetir o valor.
- Armazenamento do sistema do nó (`local`): não é removido nem desligado.
- Armazenamento com discos de máquinas: a remoção é recusada com a lista
  das máquinas; com só imagens ou backups, o plano avisa o que deixa de
  aparecer.
- Armazenamento usado por agendamento de backup: o plano avisa qual
  agendamento fica sem destino.
- Desligar um armazenamento com discos de máquinas ligadas: pede `--force`.
- Grupo de volumes, thin pool, pool ZFS ou pasta que não existe no nó: o
  Proxmox recusa ou o armazenamento fica inativo; a mensagem dele chega
  inteira.
- Servidor NFS, CIFS ou de backup que não responde: o Proxmox recusa a
  criação; a mensagem chega inteira, com segredos mascarados.
- Tipo fora do recorte (Ceph, iSCSI e os demais): aparece na leitura como
  somente leitura.
- Campo que o tipo não permite mudar depois de criado (servidor, caminho,
  exportação): recusado antes do envio, com a orientação de remover e criar.
- Nó offline: o uso daquele nó fica de fora e a leitura diz qual.
- Token sem `Datastore.Allocate` ou `Datastore.Audit`: a ação falha com a
  permissão que falta.

