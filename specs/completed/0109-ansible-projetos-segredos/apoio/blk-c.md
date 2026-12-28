#### Contexto existente

O cadastro de conexões do Proxmox (spec 0090) é o modelo do cadastro de
projetos; o cofre `credentials.json` guarda a chave de cada ambiente; as
rotas de senha da spec 0100 são o modelo das rotas de segredo; o registro de
operações dá fila, andamento e auditoria.

#### Arquitetura e módulos

- `shared/ansible/projects.ts`: cadastro, reconhecimento e criação.
- `shared/ansible/files.ts`: leitura e escrita segura dentro do projeto, com
  diferença, conferência de mudança por fora e cópia.
- `shared/ansible/inventory.ts`: leitura com máscara e edição em YAML e INI.
- `shared/ansible/run.ts`: o processo do Ansible, o cliente da chave e a
  máscara da saída. `connect.ts`: conexão, fatos e diagnóstico.
- `shared/ansible/secrets.ts` e `scan.ts`: segredos e procura.
- `shared/ansible/keys.ts`: chaves por ambiente.
- `shared/commands/ansible.ts`: os commands.

