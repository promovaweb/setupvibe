# Teste da gestão de contas Linux (v2.0.0-dev.36)

Este roteiro confere, numa máquina descartável, a gestão de contas que entrou
na versão 2.0.0-dev.36: listar contas, ver a ficha, criar usuário com e sem
sudo, trocar o modo de sudo e usar o painel **Usuários** da TUI. Todos os
endereços apontam para a branch `v2`.

Os comandos criam contas e regras sudo de verdade. Rode numa VPS de teste ou
num contêiner, nunca na sua máquina de trabalho.

## 1. Preparar a máquina

Escolha uma das duas opções.

**VPS Debian 12, Debian 13 ou Ubuntu 24.04.** Entre como root ou como um
administrador com sudo.

**Contêiner local.** Abre um Debian 13 limpo que some ao sair:

```bash
docker run --rm -it debian:13 bash
apt-get update && apt-get install -y curl ca-certificates sudo passwd openssh-client
```

## 2. Instalar a versão de teste

O instalador baixa o binário da GitHub Release e confere o SHA256. Fixe a
versão para não depender do canal:

```bash
curl --proto '=https' --tlsv1.2 -fsSL -o install-setupvibe.sh \
  https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_VERSION=2.0.0-dev.36 sh install-setupvibe.sh --edition server
setupvibe --version
setupvibe edition set server
```

O `setupvibe --version` precisa mostrar `2.0.0-dev.36`. O `edition set` grava
a edição padrão, e por isso os comandos abaixo dispensam o nome da edição.
Para testar a Desktop ou a Remote, troque `server` nas duas linhas por
`desktop` ou `remote`.

Se preferir o canal beta em vez da versão fixa:

```bash
curl --proto '=https' --tlsv1.2 -fsSL \
  https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh \
  | SETUPVIBE_CHANNEL=beta sh -s -- --edition server
```

## 3. Listar contas e abrir a ficha

```bash
setupvibe user list
setupvibe user list --json
setupvibe user list root
setupvibe user list root --json
```

Confira:

- [ ] a lista traz root, contas de serviço (como `daemon` e `nobody`) e
  contas criadas fora do SetupVibe;
- [ ] a ficha de root mostra UID, GID, grupos, diretório pessoal, shell,
  regras sudo e estado da senha;
- [ ] `setupvibe user list nao-existe` termina com o código 6
  (`echo $?` logo depois).

## 4. Criar contas

Comece pelo plano, que não altera nada:

```bash
setupvibe user create ana --dry-run
```

Agora crie três contas, uma por modalidade. O programa pede a senha duas
vezes, sem mostrar o que você digita:

```bash
setupvibe user create ana
setupvibe user create bia --sudo
setupvibe user create caio --nopasswd
```

Para automação, a senha também pode chegar por pipe:

```bash
printf 'Senha-de-teste-123\n' | setupvibe user create davi --sudo --password-stdin
```

Confira:

- [ ] `id ana` não mostra o grupo `sudo`; `id bia` e `id caio` mostram;
- [ ] `sudo -l -U caio` mostra a regra `NOPASSWD`; `sudo -l -U bia`, não;
- [ ] `su - bia` aceita a senha definida e `sudo -v` pede essa senha;
- [ ] confirmação diferente da senha, senha vazia ou Ctrl+C no prompt não
  criam a conta (`id nome` responde que ela não existe);
- [ ] `setupvibe user create ana` de novo falha sem alterar a conta.

## 5. Chave SSH

Gere uma chave de teste e crie uma conta com ela:

```bash
ssh-keygen -t ed25519 -N '' -f ./teste
setupvibe user create eva --sudo --ssh-key ./teste.pub
cat /home/eva/.ssh/authorized_keys
```

- [ ] o arquivo traz a chave, pertence a `eva` e tem permissão `600`;
- [ ] uma chave inválida (`--ssh-key "abc"`) é recusada antes de criar a
  conta.

## 6. Trocar o modo de sudo

```bash
setupvibe user sudo ana
setupvibe user sudo ana --nopasswd
setupvibe user sudo ana
setupvibe user nopasswd bia
setupvibe user nopasswd bia --remove
```

Depois de cada linha, rode `sudo -l -U ana` ou `sudo -l -U bia` e confira:

- [ ] `user sudo ana` coloca a conta no grupo administrativo sem perder os
  outros grupos nem a senha;
- [ ] `--nopasswd` acrescenta a regra sem senha, e um novo `user sudo ana`
  sem a opção remove só a regra criada pelo SetupVibe;
- [ ] `user nopasswd bia --remove` remove a regra e mantém o sudo comum.

## 7. Painel Usuários na TUI

Abra a TUI num terminal com pelo menos 80×24:

```bash
setupvibe
```

Tecle `3` (ou clique em **Usuários**) e confira:

- [ ] a lista mostra as mesmas contas do `user list`, com filtro;
- [ ] Enter ou duplo clique numa conta abre a ficha, e Esc fecha a ficha
  mantendo a seleção e o filtro;
- [ ] `n` abre **Criar usuário** com nome, permissão (sem sudo, sudo com
  senha, sudo sem senha), senha, confirmação e chave pública opcional;
- [ ] criar uma conta mostra o progresso por etapa e o resultado, e um erro
  oferece nova tentativa;
- [ ] **Atribuir sudo** numa conta existente pede confirmação com o nome da
  conta e a modalidade;
- [ ] `u` relê as contas depois de uma mudança feita pelo CLI;
- [ ] a tela continua inteira ao redimensionar o terminal para 80×24.

## 8. Conta de trabalho do `auto`

Rode como root, numa máquina ainda sem a conta:

```bash
setupvibe auto --user dev --dry-run
setupvibe auto --user dev
```

- [ ] o programa pede a senha da conta `dev` antes de criá-la;
- [ ] ao terminar, `sudo -l -U dev` não mostra a regra temporária sem senha;
- [ ] repetir com uma conta que já existe preserva a senha e os grupos dela.

## 9. Limpar

No contêiner, basta sair. Na VPS, remova as contas de teste:

```bash
for u in ana bia caio davi eva dev; do sudo userdel -r "$u" 2>/dev/null; done
sudo rm -f /etc/sudoers.d/90-setupvibe-*
```

## Como relatar

Para cada item que falhar, anote a edição, o sistema (`cat /etc/os-release`),
o comando, a saída com `--json` e o código de saída (`echo $?`). Abra uma
issue em [promovaweb/setupvibe](https://github.com/promovaweb/setupvibe/issues)
ou comente na tarefa da lista SetupVibe v2 do ClickUp.
