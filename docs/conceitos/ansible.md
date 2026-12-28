# Ansible

O Ansible configura vários servidores a partir de uma máquina. Você descreve num arquivo como cada servidor deve ficar, e ele entra por SSH e faz as mudanças, sem instalar nada permanente do outro lado.

O módulo Ansible do SetupVibe cuida do que vem antes disso: a lista de máquinas, as variáveis, as senhas cifradas, a chave que as abre, o teste de conexão e o diagnóstico. Ele funciona pelo CLI, pela TUI, pela interface web, pela API e pelo MCP, em todas as edições menos `windows`.

Os arquivos são os do próprio Ansible. Quem recebe o projeto sem o SetupVibe consegue usá-lo com `ansible-playbook`.

## Termos

| Termo | O que é |
| --- | --- |
| Projeto | A pasta com tudo: máquinas, variáveis, segredos e playbooks. O SetupVibe guarda só o nome e o caminho dela. |
| Playbook | O arquivo com o que deve acontecer nos servidores, como instalar um pacote ou copiar um arquivo. |
| Ambiente | Um conjunto de máquinas separado, como `production` e `staging`. Cada um tem o próprio inventário, os próprios segredos e a própria chave. |
| Inventário | A lista de máquinas de um ambiente, com o endereço e a conta de cada uma. |
| Grupo | Um nome para várias máquinas, como `web` ou `db`. Uma máquina pode estar em mais de um. |
| Variável | Um valor com nome, como `http_port`. Vale para todas as máquinas do ambiente, para um grupo ou para uma máquina. |
| Segredo | Uma variável que ninguém deve ler no arquivo, como uma senha. O valor fica cifrado. |
| Chave | A senha que cifra e abre os segredos de um ambiente. O Ansible a chama de senha do Vault. |

## Onde cada coisa fica

`ansible project init ~/infra` cria estes arquivos:

```text
~/infra
├── ansible.cfg
├── .gitignore
├── inventory
│   └── production
│       ├── hosts.yml
│       └── group_vars
│           └── all
│               └── vars.yml
└── playbooks
```

| O que | Onde |
| --- | --- |
| Máquinas e grupos | `inventory/<ambiente>/hosts.yml` |
| Variáveis de todas as máquinas | `group_vars/all/vars.yml`, dentro do ambiente |
| Variáveis de um grupo ou de uma máquina | `group_vars/<grupo>/vars.yml` ou `host_vars/<máquina>/vars.yml` |
| Segredos, cifrados | `vault.yml`, ao lado do `vars.yml` do mesmo alcance |
| Chave de cada ambiente | cofre do SetupVibe, em `~/.setupvibe/`, fora do projeto |
| Lista de projetos | `~/.setupvibe/service.db` |
| Cópias feitas antes de trocar a chave | `~/.setupvibe/ansible/backups/` |

Um segredo ocupa dois lugares. O valor cifrado vai para o `vault.yml` com o nome `vault_db_password`, e o `vars.yml` ganha `db_password: "{{ vault_db_password }}"`. No playbook você usa `db_password`, e quem lê o projeto vê que o segredo existe sem ver o valor.

## O que vai para o Git

| Vai para o Git | Nunca vai |
| --- | --- |
| `ansible.cfg`, inventário, variáveis e playbooks | a chave do ambiente |
| `vault.yml`, porque está cifrado | o arquivo `.svkey` de uma cópia da chave |

O `.gitignore` criado pelo SetupVibe já exclui `.vault_pass*` e `*.svkey`. O `key export` também recusa gravar dentro de um repositório Git.

Guardar a chave junto dos arquivos seria deixar a porta trancada com a chave na fechadura: quem copia o repositório abriria tudo.

## Guarde uma cópia da chave

A chave nasce nesta máquina e só existe nela. Sem a chave, os segredos não abrem: nem o SetupVibe nem o Ansible conseguem recuperar os valores. Restaria criar outra chave e gravar cada senha de novo.

Por isso, exporte uma cópia logo depois de criar a chave. O arquivo sai cifrado por uma frase que você escolhe, com 12 caracteres ou mais. Guarde a frase num gerenciador de senhas e o arquivo em outro lugar, porque um não serve sem o outro. `ansible key list` mostra quando a última cópia foi feita.

## Do projeto novo à primeira conexão

O exemplo usa a edição Linux. Troque `linux` por `remote`, `macos`, `omarchy` ou `server`, conforme a sua máquina. No Windows, trabalhe com `remote` dentro da distro do WSL, porque o Ansible não roda no Windows.

Todo comando que muda algo mostra o plano e pergunta antes. Acrescente `--dry-run` para ver só o plano. Com um projeto e um ambiente, `--project` e `--env` são dispensáveis.

1. Instale o Ansible:

   ```bash
   setupvibe linux install ansible
   ```

2. Crie o projeto, com o ambiente `production`:

   ```bash
   setupvibe linux ansible project init ~/infra
   ```

3. Crie um grupo e ponha uma máquina nele. O endereço é o do seu servidor, como um VPS da StayCloud, e `deploy` é a conta que você usa nele:

   ```bash
   setupvibe linux ansible group add web
   setupvibe linux ansible host add web-01 --address 10.0.0.11 --user deploy --group web
   ```

4. Entre uma vez com `ssh` e confira a identidade do servidor. O Ansible recusa uma máquina que o seu SSH ainda não conhece:

   ```bash
   ssh deploy@10.0.0.11
   ```

5. Teste a conexão. `reached` quer dizer que o Ansible consegue trabalhar na máquina:

   ```bash
   setupvibe linux ansible ping
   ```

6. Crie a chave do ambiente e faça a cópia dela. O comando pede a frase num campo escondido:

   ```bash
   setupvibe linux ansible key generate
   setupvibe linux ansible key export --out ~/production.svkey
   ```

7. Guarde a senha do sudo da máquina. O valor também é digitado num campo escondido e nunca vai no comando:

   ```bash
   setupvibe linux ansible secret set --as become --host web-01
   ```

8. Crie um segredo aleatório para um serviço, sem precisar ver o valor:

   ```bash
   setupvibe linux ansible secret generate db_password --group web
   ```

9. Confira o projeto. O diagnóstico traz a solução de cada problema:

   ```bash
   setupvibe linux ansible doctor
   ```

Para ver um segredo depois, use `ansible secret show db_password --group web --reveal` num terminal.

## Um projeto que já existe

`project add` registra a pasta sem mudar nenhum arquivo:

```bash
setupvibe linux ansible project add ~/infra
```

Se ele já tem arquivos cifrados, cadastre a senha do Vault que a equipe usa. O SetupVibe só guarda a chave se ela abrir os arquivos:

```bash
setupvibe linux ansible key set --env production
```

Depois procure senhas em texto aberto:

```bash
setupvibe linux ansible secret scan
```

A lista traz o arquivo, a linha e o motivo, sem mostrar o valor. `secret protect` leva um deles para o arquivo cifrado e deixa a citação no lugar:

```bash
setupvibe linux ansible secret protect smtp_password --file inventory/production/group_vars/web/vars.yml
```

A coluna `IN GIT` diz se o valor já foi para o histórico do Git. Nesse caso, cifrar agora não basta, porque as versões antigas continuam lá. Troque a senha no serviço e grave a nova com `ansible secret set`.

## Levar para outra máquina

O projeto vai pelo Git, e a chave vai pelo arquivo exportado. Na máquina nova, com o repositório clonado e o arquivo `.svkey` copiado:

```bash
setupvibe linux ansible project add ~/infra
setupvibe linux ansible key import ~/production.svkey
setupvibe linux ansible doctor
```

O `key import` pede a frase e só guarda a chave se ela abrir os segredos do projeto. Apague o arquivo da máquina nova depois.

## Trocar a chave

Troque a chave quando alguém sai da equipe ou quando ela pode ter vazado:

```bash
setupvibe linux ansible key rotate --dry-run
setupvibe linux ansible key rotate --confirm-name production
setupvibe linux ansible key export --out ~/production-new.svkey
```

O SetupVibe cifra de novo todos os arquivos do ambiente, ou deixa tudo como estava se algo falhar. Se a troca for interrompida, a próxima execução termina o trabalho.

A cópia antiga da chave não abre mais os arquivos novos. Envie a mudança pelo Git e importe a chave nova nas outras máquinas. Se a chave vazou, troque também as senhas nos serviços: as versões antigas do repositório ainda abrem com ela.

## Rodar um playbook

O SetupVibe ainda não executa playbooks. Use o `ansible-playbook`, com a chave guardada no cofre. Crie `~/infra/playbooks/check.yml`:

```yaml
- name: Check the web servers
  hosts: web
  tasks:
    - name: Show the system
      ansible.builtin.debug:
        msg: "{{ ansible_facts['distribution'] }}"
```

Rode de dentro da pasta do projeto:

```bash
cd ~/infra
ansible-playbook playbooks/check.yml --vault-id production@~/.setupvibe/ansible/setupvibe-linux-client
```

O programa `setupvibe-linux-client` lê a chave do cofre e a entrega ao Ansible, sem gravá-la em nenhum arquivo. O nome segue a edição, como `setupvibe-remote-client`. Ele aparece depois do primeiro comando que usa a chave, como `ansible ping`, e descobre o projeto pela pasta atual. Para outro ambiente, troque as duas partes: o inventário com `-i inventory/staging` e o nome antes do `@`.

## Quem pode ver o quê

| Onde | O que faz com segredos e chaves |
| --- | --- |
| CLI | grava, gera, cifra e mostra um valor, só num terminal e com `--reveal`; cuida das chaves |
| TUI e web | gravam e geram segredos, cuidam das chaves e nunca mostram um valor guardado |
| API | recebe valores e chaves só com a sessão da interface web, em rotas próprias; a chave da API é recusada nelas |
| MCP | vê os nomes, gera um segredo novo e cifra um valor aberto; não recebe nem mostra valor ou chave |

O MCP fica de fora dos valores porque tudo o que uma tool devolve entra na conversa do agente e pode ficar gravado lá.

## Problemas comuns

| O que aparece | Causa | O que fazer |
| --- | --- | --- |
| `Ansible is not installed` | falta o programa, ou ele não está no `PATH` | rode o comando de instalação da mensagem e abra outro terminal |
| `has no key in the vault` | a chave do ambiente não está nesta máquina | importe a cópia com `ansible key import`, ou cadastre com `ansible key set` |
| `does not open` ao cadastrar ou importar | a chave é de outro ambiente ou de antes de uma troca | peça a chave atual a quem a trocou; nada foi mudado |
| `Attempting to decrypt but no vault secrets found` | o Ansible encontrou segredos sem ter a chave | importe ou cadastre a chave; no `ansible-playbook`, passe `--vault-id` |
| `refused` no `ping` | o servidor não aceitou a conta ou a chave SSH | teste com `ssh` usando a mesma conta e corrija com `ansible host set` |
| a identidade SSH mudou | o servidor foi reinstalado, ou outro responde no lugar dele | confirme com quem cuida do servidor e só então rode o `ssh-keygen -R` da mensagem |
| a identidade SSH não é conhecida | você nunca entrou nesse servidor por esta máquina | conecte uma vez com `ssh` e confira a identidade |
| `down` no `ping` | máquina desligada, endereço errado ou porta fechada | confira se ela está ligada, o endereço e a porta |
| falta a senha do sudo | a conta precisa de senha para administrar a máquina | grave com `ansible secret set --as become --host <máquina>` |
| falta o Python | a máquina não tem o Python 3, que o Ansible usa | instale o pacote `python3` nela |
| `changed since the plan` | um arquivo mudou depois do plano | leia o plano de novo e repita |

## O que ainda não existe

- Executar playbooks, com progresso e histórico: por enquanto, use `ansible-playbook`.
- Instalar roles e coleções do Galaxy: use `ansible-galaxy`.
- Conferir o estilo dos playbooks com o `ansible-lint`.

## Onde consultar

- Commands: [Remote](../../remote/docs/cli.md), [macOS](../../platforms/macos/docs/cli.md), [WSL](../../platforms/wsl/docs/cli.md), [Omarchy](../../omarchy/docs/cli.md), [Linux](../../linux/docs/cli.md) e [Server](../../server/docs/cli.md)
- Item do catálogo: [Ansible](../itens/devops/ansible.md)
- Tela e teclas: [A TUI](../user/04-a-tui.md)
- Interface web, API e MCP por HTTP: [Serviço, web, API e MCP por HTTP](../user/12-servico-web-api-e-mcp.md)
- [Documentação oficial do Ansible](https://docs.ansible.com/)

Voltar para os [conceitos](README.md).
