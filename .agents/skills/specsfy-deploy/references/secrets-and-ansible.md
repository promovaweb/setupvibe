# Secrets, Ansible Vault e playbooks

Referência da skill `specsfy-deploy` para gerenciar variáveis, secrets do Docker Swarm e automação Ansible sem vazamento de credenciais.

## Separação entre variáveis e secrets

| Tipo | Onde fica o metadado | Onde fica o valor | Como chega ao container |
| --- | --- | --- | --- |
| Variável não secreta | `deploy/deploy.json` (`env[]`, `secret: false`) e `deploy/.env.example` | `deploy/deploy.json` e `deploy/stack.yml` (`environment:`) | Variável de ambiente comum |
| Secret | `deploy/deploy.json` (`secrets[]`, sem campo `value`) | `deploy/ansible/inventory/group_vars/all/vault.yml` (cifrado) | Docker Secret em `/run/secrets/<nome>` + `<NOME>_FILE` |

Regras operacionais:

- `deploy/deploy.json` guarda apenas `name`, `envName`, `description`, `services[]`, `vaultKey`, `swarmName`, `version` e `status` (`missing`, `in-vault` ou `synced`).
- Use `specsfy deploy env set <NOME> --secret` para mover uma variável comum para `secrets[]` sem editar JSON à mão.
- Sempre que um runtime ou imagem oficial aceitar `<NOME>_FILE` (como `POSTGRES_PASSWORD_FILE`, `DB_PASSWORD_FILE` ou leitura direta de `/run/secrets/<nome>`), prefira o arquivo montado em vez de exportar a credencial em variável de ambiente.

## Ansible Vault e senha fora do repositório

1. O arquivo cifrado fica em `deploy/ansible/inventory/group_vars/all/vault.yml`.
2. A senha do Vault fica exclusivamente no cofre global do binário (`getCredential`), nunca dentro do repositório Git nem em arquivos de texto no projeto.
3. Para conferir quais secrets faltam no Vault, rode `specsfy deploy vault status`.
4. Para preencher secrets ausentes, oriente `specsfy deploy vault fill` (no terminal com entrada oculta ou pelo formulário da área Deploy no painel).
5. `specsfy deploy vault reveal` exige `--reveal` explícito e gera registro de auditoria; o agente nunca executa `reveal` sem solicitação expressa da pessoa e nunca cola valores secretos em respostas ou logs.

## Sincronização com Docker Secrets e versionamento `_vN`

O Docker Swarm trata secrets como imutáveis pelo nome: não é possível sobrescrever o conteúdo de um secret já anexado a um serviço em execução.

Por isso, `specsfy deploy vault sync` (e o playbook `secrets.yml`) versiona cada secret por sufixo numérico:

1. Gera o nome versionado `<swarmName>_v<version>` (por exemplo, `db_password_v1`, depois `db_password_v2` na rotação).
2. Cria o Docker Secret no manager com `no_log: true` para não expor o valor na saída do Ansible.
3. Atualiza a referência em `deploy/deploy.json` e regenera `deploy/stack.yml` via `specsfy deploy stack generate`, apontando o serviço para o novo nome versionado.
4. Após o `deploy.yml` convergir com o novo secret montado em `/run/secrets/<nome>`, a versão antiga pode ser removida com segurança.

## Estrutura e ordem dos playbooks Ansible

```text
deploy/ansible/
├── ansible.cfg
├── inventory/
│   ├── hosts.yml
│   └── group_vars/
│       └── all/
│           ├── vars.yml
│           └── vault.yml
└── playbooks/
    ├── setup.yml       # pacotes base, usuário operacional, Docker Engine, firewall
    ├── swarm.yml       # docker swarm init/join, labels de nós, redes overlay
    ├── secrets.yml     # sincroniza Vault -> Docker Secrets versionados (_vN)
    └── deploy.yml      # copia stack.yml, valida com docker stack config e aplica deploy
```

Regras para executar os playbooks:

1. Mantenha `group_vars/` dentro de `inventory/`; fora desse diretório o Ansible não carrega as variáveis.
2. Execute sempre `specsfy deploy ansible check` (`--check --diff`, sem revelar segredos) antes de rodar qualquer playbook com escrita.
3. Aplique na ordem `setup.yml` -> `swarm.yml` -> `secrets.yml` -> `deploy.yml` usando `specsfy deploy ansible run <playbook>`, somente após autorização explícita para o ambiente alvo.
4. Todo playbook deve ser idempotente: uma segunda execução consecutiva no mesmo alvo deve terminar sem tarefas `changed`.
