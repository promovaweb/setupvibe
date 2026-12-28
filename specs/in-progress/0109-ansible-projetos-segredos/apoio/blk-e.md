#### Jobs e processamento assíncrono

Teste de conexão, fatos e troca de chave rodam como operações, com andamento
por máquina ou por arquivo.

#### Estrutura de arquivos

```text
migrations/service/0008_ansible_projects.ts
shared/ansible/{projects,files,inventory,run,connect,secrets,scan,keys}.ts
shared/commands/ansible.ts
shared/service/api/routes/ansible.ts
shared/service/api/{operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/ansible.ts
shared/tests/ansible-*.test.ts, shared/tests/tui-ansible.test.ts
web/src/modules/ansible/
web/tests/modules/ansible.test.tsx
```

### 9. Modelo de dados

#### Entidades

`ansible_projects`: nome (chave), caminho real, data do cadastro e data da
última leitura. As máquinas, as variáveis e os segredos vivem nos arquivos
do projeto. A chave de cada ambiente vive no cofre, com um nome derivado do
projeto e do ambiente; a tabela não guarda segredo. A data da última
exportação de cada chave fica junto do projeto.

#### Estados e transições

Um ambiente está sem chave, com chave que abre os arquivos ou com chave que
não abre. Uma escrita passa por plano, confirmação, conferência e resultado.

#### Migração e retenção

Migração aditiva. Tirar um projeto do cadastro remove a linha e pergunta
sobre as chaves dele, que não são apagadas sem pedido.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: o módulo Ansible na web e a aba Ansible na TUI.

