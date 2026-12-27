#### Erros e casos-limite

- Disco do sistema (o que guarda a raiz, o boot ou o pool do sistema do
  nó): marcado na leitura e recusado em inicializar, limpar e criar pool,
  com nenhuma opção que mude isso.
- Disco em uso (partições, LVM, ZFS, montado, RAID, Ceph, mapeador de
  dispositivos): recusado em inicializar e em criar pool; limpar recusa
  quando há dono ativo (pool, grupo de volumes, montagem) e manda remover o
  pool antes.
- Caminho que é partição (`/dev/sda1`, `/dev/nvme0n1p1`): recusado nas
  ações de disco inteiro.
- Caminho instável: `/dev/sdX` pode mudar entre reinícios; o plano mostra o
  modelo, o número de série e o tamanho, e a execução confere que o disco
  ainda é o mesmo do plano.
- Disco sem SMART (USB, controladora RAID, disco virtual): a leitura diz
  que a saúde não é informada, sem falhar.
- Nome de pool: letras, números, `-`, `_` e `.`, começando por letra; o
  mesmo nome não pode existir como pool nem como armazenamento.
- ZFS: quantidade de discos por nível; discos de tamanhos diferentes geram
  aviso; `ashift` de 9 a 16, padrão 12; compressão padrão `on`.
- LVM e LVM-thin: um disco por pool; diretório: um disco, `ext4` ou `xfs`.
- Remover pool: recusado quando o armazenamento registrado sobre ele guarda
  disco de máquina ou de contêiner; com `--cleanup-disks` os discos ficam
  vazios, e o plano avisa.
- Limpar disco por token de API: o Proxmox recusa todo token nessa rota; a
  execução vale só pela conexão local (DEC-009).
- Nó offline: a lista traz os outros nós e avisa.
- Token sem `Sys.Audit` para ler ou sem `Sys.Modify` para mudar (e
  `Datastore.Allocate` para registrar o armazenamento): a ação falha com a
  permissão que falta.
- Rota que não serve a um token: o lote 1 confere nos fontes; se alguma
  exigir `root@pam`, a ação vale só pela conexão local e a spec registra.

