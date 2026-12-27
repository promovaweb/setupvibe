#### Erros e casos-limite

- Firewall do datacenter desligado: as regras existem e não valem; a
  leitura avisa em todos os níveis.
- Ligar o firewall do datacenter, pôr a política de entrada em DROP ou
  REJECT, ou tirar a única regra ligada que aceita a porta 8006: recusado
  sem `--allow-lockout`.
- Conexão local: não há rede entre o SetupVibe e o Proxmox; a recusa vira
  aviso no plano.
- Regra que mudou entre o plano e a execução: o Proxmox recusa pelo digest
  e o command manda ler de novo.
- A posição de uma regra muda quando outra é criada, movida ou removida: o
  plano mostra a regra inteira, não só a posição.
- Regra que usa um grupo: tem só o grupo, a interface e o estado.
- Porta sem protocolo nem macro: recusada.
- Origem e destino aceitam endereço, faixa, alias e `+conjunto`; o que não
  existe é recusado antes do envio.
- Grupo, alias ou conjunto em uso: a remoção é recusada com os lugares.
- Conjunto com entradas: a remoção pede `--force`.
- Máquina com o firewall ligado e a placa sem a opção `firewall`: a leitura
  avisa que as regras não valem para essa placa.
- Nó offline: a leitura do nó e das máquinas dele diz isso; a do
  datacenter segue.
- Token sem `Sys.Audit`, `Sys.Modify`, `VM.Audit` ou `VM.Config.Network`: a
  ação falha com a permissão que falta.

