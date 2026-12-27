#### Erros e casos-limite

- Seleção: os critérios se combinam por interseção; pelo menos um é
  obrigatório; modelos nunca entram; o plano diz quantos guests ficaram
  fora e por quê (modelo, já no estado pedido, travado por outra tarefa).
- Guest que já está no estado pedido: fica fora do envio, dito no plano.
- Guest gerido pela alta disponibilidade: entra com o aviso de que o
  pedido vai pelo gerente de alta disponibilidade, como a spec 0103 faz
  para um guest só.
- Guest com proteção ligada: ligar e desligar valem; o plano avisa.
- Falha em um guest: os outros seguem, salvo com `--stop-on-error`; o
  resultado traz cada um, e o command termina com erro se algum falhou.
- Limite de simultâneos: padrão 2, máximo 8; a ordem segue a ordem de
  boot do guest quando existe, e depois o VMID.
- Confirmação por quantidade: `--confirm-count` precisa bater com a
  quantidade de guests que a ação vai tocar na hora da execução; se a
  seleção mudou, recusa.
- Etiqueta: letras minúsculas, números, `-`, `_`, `.` e `+`, começando por
  letra ou número, como o Proxmox aceita (o lote 1 confere nos fontes); o
  `PUT` leva a lista inteira, porque o Proxmox substitui; etiquetas que o
  token não pode tirar ficam como estão.
- Regras do datacenter: quando o usuário do token só pode usar etiquetas
  registradas, o plano avisa que o Proxmox pode recusar; o erro chega
  inteiro.
- Pool: nome como o Proxmox aceita; remover só vazio; pôr um guest que
  está em outro pool pede `--move`; um armazenamento pode estar em vários
  pools.
- Nó inteiro: `stopall` e `migrateall` pedem o nome do nó digitado;
  `migrateall` mostra no plano, por guest, se vai ao vivo e o que impede
  (disco local, dispositivo preso, destino sem o armazenamento), usando a
  conferência da spec 0091; nó único não tem destino.
- Tarefa do nó inteiro: é uma tarefa só do Proxmox; o command acompanha e
  mostra as linhas finais do registro, mascaradas.
- Rota que não serve a um token ou privilégio diferente da documentação: o
  lote 1 confere nos fontes e registra.

