### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (projetos, inventário e conexão na CLI): T001 a T010 e T030 a T033.
2. Lote 2 (segredos e chaves na CLI): T011 a T017 e T034 a T036.
3. Lote 3 (API e MCP): T018 a T023, T037 e T038.
4. Lote 4 (web, mockup e Storybook): T024 a T026 e T039 a T041.
5. Lote 5 (TUI): T027 a T029 e T042.
6. Lote 6 (manuais): T043.

T044 fica com o orquestrador, com o ensaio no Ansible real, o commit e a
release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- O Ansible instalado na máquina para o uso real; as edições omarchy, macos,
  wsl e remote ganham o item de instalação quando ainda não o têm.
- O cofre do SetupVibe e o registro de operações.

#### Riscos

- Vazar segredo pela leitura do inventário ou pela saída do Ansible → máscara
  por nome e por valor numa única função por onde toda saída passa, com
  teste em cada superfície e no ensaio real.
- Estragar um arquivo do operador → edição que preserva o texto, diferença
  no plano, conferência com o Ansible, escrita atômica e volta na falha.
- Perder a chave → cópia pedida ao gerar, exportação cifrada e lembrete no
  diagnóstico.
- Outro programa do mesmo usuário chamar o cliente da chave → é o mesmo
  alcance de um arquivo de senha do Vault; o manual diz isso.
- Diferença entre versões do Ansible → faixa testada no diagnóstico e saídas
  gravadas de uma versão real.

#### Suposições

- O operador já tem acesso SSH às máquinas, por chave ou por senha guardada
  como segredo.

### 17. Decisões

- **DEC-001**: segredos no projeto, com Ansible Vault; só a chave no cofre
  do SetupVibe (Luiz, 27/12/2026).
- **DEC-002**: uma chave por ambiente, com o nome do ambiente como
  identificador do Vault.
- **DEC-003**: tabela `ansible_projects` só com o cadastro; nada do conteúdo
  do projeto é copiado.
- **DEC-004**: o segredo fica em `vault.yml` com o prefixo `vault_`, e
  `vars.yml` cita a referência, como o manual do Ansible recomenda. Projeto
  que já usa outra organização mantém a dele.
- **DEC-005**: a chave chega ao Ansible por um programa cliente que chama o
  próprio binário.
- **DEC-006**: os commands ficam sob `ansible`: `project`, `inventory`,
  `host`, `group`, `var`, `ping`, `facts`, `doctor`, `secret` e `key`. No
  MCP há duas tools, `ansible_projects` e `ansible_action`.
- **DEC-007**: o MCP gera e protege segredos, e nunca define nem mostra um
  valor, não remove segredo nem projeto e não mexe em chave.
- **DEC-008**: a execução de playbooks e os complementos ficam para duas
  specs seguintes.

