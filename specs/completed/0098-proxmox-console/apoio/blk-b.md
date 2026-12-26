#### Erros e casos-limite

- VM sem porta serial: não há console de texto; o command explica como
  criar (`serial0: socket`) e mostra o endereço do console gráfico.
- Máquina desligada ou modelo: nenhuma sessão; o motivo aparece.
- Entrada que não é terminal (pipe, CI, agente): a sessão é recusada antes
  de qualquer requisição.
- Queda da rede no meio da sessão: o WebSocket fecha, o terminal volta ao
  modo normal e o command diz que a sessão caiu.
- Certificado próprio do Proxmox: o WebSocket segue a mesma regra de
  verificação da conexão.
- Conexão local com a máquina em outro nó do cluster: `qm` e `pct` só
  alcançam o próprio nó; o command recusa e mostra o endereço.
- Conexão local sem endereço de rede: o endereço do console usa o que o
  Proxmox informa do nó, ou fica ausente com a explicação.
- Ctrl+] dentro da máquina: fica reservado para sair; a tecla é mostrada
  antes de a sessão começar.
- Token sem `VM.Console` ou `Sys.Console`: a ação falha com a permissão
  que falta.

