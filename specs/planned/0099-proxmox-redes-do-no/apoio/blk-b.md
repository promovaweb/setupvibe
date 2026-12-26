#### Erros e casos-limite

- Nó sem `ifupdown2`: o Proxmox recusa aplicar sem reinício; a mensagem
  dele chega inteira e o command diz que a mudança vale no próximo reinício
  do nó.
- Mudanças pendentes feitas por outra pessoa na interface do Proxmox:
  aparecem na leitura e entram no plano de aplicar, que mostra a diferença
  inteira.
- Interface de gerência: a que tem o endereço pelo qual a conexão alcança o
  nó, ou a que tem o gateway padrão quando o endereço não bate (conexão por
  nome ou local), com as portas e os membros dela.
- Bridge em uso por máquinas: a remoção avisa quais ficam sem rede.
- Porta que já está em outra bridge ou bond: recusada antes do envio.
- Dois gateways padrão da mesma família: recusado antes do envio.
- Interface de Open vSwitch ou de SDN: aparece na leitura como somente
  leitura.
- Nó offline: nenhuma leitura nem mudança; os outros nós seguem.
- Token sem `Sys.Audit` ou `Sys.Modify`: a ação falha com a permissão que
  falta.

