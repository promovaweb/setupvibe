#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0100 é a base: transporte,
conexões (com o identificador do token de cada uma), o cofre de segredos e
o tratamento da senha da spec 0100.

#### Arquitetura e módulos

- `shared/proxmox/access.ts`: a leitura dos cinco recursos e das permissões
  efetivas, a marca do acesso da conexão, e os planos e a execução das
  escritas, com a validação, os segredos fora de tudo o que é gravado e a
  proteção do acesso em uso.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox access`.

