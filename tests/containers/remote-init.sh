#!/usr/bin/env bash
# =============================================================================
# QA remoto do SetupVibe: `remote init` em Debian/Ubuntu limpos
#
# Roteiro de fumaça a partir de um binário compilado e de uma imagem base.
# Sem `docker build`, `docker exec`, `docker cp` e sem arquivo temporário no
# host: a primeira sessão entra por `docker create -i + docker start -ai` e a segunda,
# após o reinício, por `docker start -ai`, lendo o mesmo roteiro do stdin. O
# binário entra por montagem somente leitura em /opt/setupvibe.
#
# Isolamento: sem privilégio, sem capability extra e sem porta publicada; o
# sshd escuta só 127.0.0.1 no convidado. A chave ed25519 é efêmera e nasce no
# convidado. Antes do primeiro init só entra `openssh-client` (ssh-keygen);
# `sudo`, `openssh-server` e `jq` entram depois, provando máquina limpa.
#
# Sudo por senha: o timestamp do sudo é por TTY, então um `sudo -S -v` sem PTY
# não vale para os processos filhos do setupvibe. O PHP roda sob `script`
# (PTY real), com a senha lida de arquivo 0600 por stdin, nunca em argv.
# Node não usa sudo. As verificações usam o shell de login real (`zsh -lc`),
# sem PATH artificial, para provar o uso depois que o `.zshenv` for corrigido.
#
# Recursos: `--cpus` e `--memory` limitam o container e MAKEFLAGS/MISE_JOBS
# limitam o build do PHP na CI e no host.
#
# Valida: `remote init` duas vezes como root com `--user devqa --ssh-key
# ARQUIVO --password-stdin --json`; códigos e JSON; usuário, sudo, Git, mise,
# Zsh, Starship, Tailscale, shell, `doctor` por SSH; authorized_keys
# preservado; senha fora dos artefatos; Node sempre, PHP com `--php`; estado
# após reiniciar o container.
#
# Uso: tests/containers/remote-init.sh /caminho/absoluto/setupvibe \
#        [--distro debian:13|ubuntu:24.04] [--php] [--keep]
# Saída: `RESULT <verificação> <0|1>` e `SKIP <verificação> <motivo>`.
# Código: 0 aprovado, 1 violação, 2 uso. QA_TIMEOUT (1800), QA_CPUS (2),
# QA_MEMORY (3g), QA_PLATFORM (repassa --platform) e DOCKER.
# =============================================================================
set -uo pipefail
BIN=""
DISTRO="debian:13"
PHP=0
KEEP=0
DOCKER=${DOCKER:-docker}
die() {
  printf 'ERRO: %s\n' "$*" >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
  --distro)
    [ $# -ge 2 ] || die "--distro exige valor"
    DISTRO=$2
    shift 2
    ;;
  --distro=*)
    DISTRO=${1#*=}
    shift
    ;;
  --php)
    PHP=1
    shift
    ;;
  --keep)
    KEEP=1
    shift
    ;;
  -h | --help)
    printf 'Uso: %s /caminho/absoluto/setupvibe [--distro IMAGEM] [--php] [--keep]\n' "${0##*/}"
    exit 0
    ;;
  -*) die "opção desconhecida: $1" ;;
  *)
    [ -z "$BIN" ] || die "informe um único binário"
    BIN=$1
    shift
    ;;
  esac
done

[ -n "$BIN" ] || die "informe o caminho absoluto do binário"
case "$BIN" in /*) ;; *) die "o caminho do binário precisa ser absoluto: $BIN" ;; esac
[ -f "$BIN" ] && [ -x "$BIN" ] || die "binário inexistente ou sem permissão: $BIN"
case "$DISTRO" in debian:* | ubuntu:*) ;; *) die "distro deve ser debian:<tag> ou ubuntu:<tag>" ;; esac
case "$DISTRO" in *[!A-Za-z0-9._:-]*) die "distro com caracteres inválidos: $DISTRO" ;; esac
command -v "$DOCKER" >/dev/null 2>&1 || die "Docker não encontrado: $DOCKER"

trap 'exit 130' INT TERM

# Roteiro do convidado. A fase vem de um marcador no container, porque
# `docker start` repete o comando original (`bash -s`) sem novos argumentos.
GUEST=$(
  cat <<'GUEST'
set -uo pipefail
BIN=/usr/local/bin/setupvibe
U=devqa
H=/home/$U
OUT=/var/tmp/qa
PW_FILE=/root/qa-pw
KEY=/root/qa-key
PUB=$KEY.pub
T=${QA_TIMEOUT:-1800}
RC=0
SSH_OPTS=(-i "$KEY" -p 2222 -o ConnectTimeout=5 -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/root/qa-known)
PW=""
fails=0
pass=0
skips=0
mkdir -p "$OUT"
ok() {
  pass=$((pass + 1))
  printf 'RESULT %s 0\n' "$1"
}
bad() {
  fails=$((fails + 1))
  printf 'RESULT %s 1\n' "$1"
}
skp() {
  skips=$((skips + 1))
  printf 'SKIP %s %s\n' "$1" "${2:-}"
}
sec() { printf '\n### %s\n' "$*"; }
chk() {
  local n=$1
  shift
  printf '\n--- %s: %s\n' "$n" "$*"
  if "$@" </dev/null >"$OUT/$n.out" 2>&1; then ok "$n"; else
    bad "$n"
    head -c 500 "$OUT/$n.out"
  fi
}
login() {
  local n=$1
  chk "$n" timeout 180 runuser -u "$U" -- env HOME="$H" TERM=dumb LANG=C.UTF-8 zsh -lc "$2"
}
json_ok() { jq -e 'type == "object" and .ok == true' "$1" >/dev/null 2>&1; }
checks_ok() { jq -e '[.data.checks[]? | select(.status == "fail")] | length == 0' "$1" >/dev/null 2>&1; }
runjson() {
  local n=$1
  shift
  printf '\n--- %s: %s\n' "$n" "$*"
  runuser -u "$U" -- env HOME="$H" TERM=dumb LANG=C.UTF-8 zsh -lc 'exec "$@"' zsh "$@" </dev/null >"$OUT/$n.json" 2>"$OUT/$n.err"
}
init_run() {
  printf '\n--- %s: %s remote init --user %s --ssh-key %s --password-stdin --json\n' "$1" "$BIN" "$U" "$PUB"
  printf '%s\n' "$PW" | timeout "$T" "$BIN" remote init --user "$U" --ssh-key "$PUB" --password-stdin --json >"$OUT/$1.json" 2>"$OUT/$1.err"
  RC=${PIPESTATUS[1]}
  printf 'codigo %s\n' "$RC"
  head -c 900 "$OUT/$1.json"
  printf '\n'
}
check_init() { if [ "$2" != 0 ] || ! json_ok "$OUT/$1.json" || ! checks_ok "$OUT/$1.json" || ! jq -e --arg user "$U" '.data.user == $user and .data.doctor.ok == true' "$OUT/$1.json" >/dev/null; then bad "$1"; else ok "$1"; fi; }
check_sudo() {
  local out="$OUT/sudo.out" c
  runuser -u "$U" -- sudo -k </dev/null >/dev/null 2>&1 || true
  if runuser -u "$U" -- sudo -n id -u </dev/null >"$out" 2>&1 && grep -qx 0 "$out"; then
    ok "$1"
    return
  fi
  printf '%s\n' "$PW" | runuser -u "$U" -- sudo -S -p '' -k id -u >"$out" 2>&1
  c=${PIPESTATUS[1]}
  if [ "$c" = 0 ] && grep -qx 0 "$out"; then ok "$1"; else
    cat "$out"
    bad "$1"
  fi
}
start_sshd() {
  mkdir -p /run/sshd
  [ -s /etc/ssh/ssh_host_ed25519_key ] || ssh-keygen -A >/dev/null 2>&1
  /usr/sbin/sshd -o ListenAddress=127.0.0.1 -p 2222 -o PidFile=/run/qa-sshd.pid 2>/dev/null || true
  [ -s /etc/ssh/ssh_host_ed25519_key.pub ] || return 1
  awk '{print "[127.0.0.1]:2222", $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub >/root/qa-known
  chmod 600 /root/qa-known
}
key_count() { grep -cxF -- "$(cat "$PUB")" "$H/.ssh/authorized_keys" 2>/dev/null || true; }
check_key() {
  local n
  n=$(key_count)
  if [ "$n" = 1 ] && [ "$(stat -c %a "$H/.ssh/authorized_keys" 2>/dev/null)" = 600 ] && [ "$(stat -c %U "$H/.ssh/authorized_keys" 2>/dev/null)" = "$U" ]; then ok "$1"; else bad "$1"; fi
}
ssh_check() {
  if ! start_sshd; then
    bad "$1"
    return
  fi
  printf '\n--- %s: ssh id -un\n' "$1"
  if ssh "${SSH_OPTS[@]}" "$U@127.0.0.1" 'id -un' </dev/null >"$OUT/$1.out" 2>&1 && grep -qx "$U" "$OUT/$1.out"; then ok "$1"; else
    bad "$1"
    head -c 400 "$OUT/$1.out"
  fi
}
doctor() {
  local c
  if ! start_sshd; then
    bad "$1"
    return
  fi
  printf '\n--- %s: doctor por SSH\n' "$1"
  timeout 300 ssh "${SSH_OPTS[@]}" "$U@127.0.0.1" "$BIN remote doctor --json" </dev/null >"$OUT/$1.json" 2>"$OUT/$1.err"
  c=$?
  printf 'codigo %s\n' "$c"
  head -c 700 "$OUT/$1.json"
  printf '\n'
  if [ "$c" = 0 ] && jq -e '.ok == true and .data.ok == true and ([.data.findings[] | select(.level == "fail")] | length == 0)' "$OUT/$1.json" >/dev/null; then ok "$1"; else bad "$1"; fi
}
install_item() {
  local n=$1 item=$2
  shift 2
  if runjson "$n" timeout "$T" "$BIN" remote install "$item" "$@" --json && json_ok "$OUT/$n.json" && checks_ok "$OUT/$n.json"; then ok "$n"; else
    bad "$n"
    head -c 500 "$OUT/$n.json"
  fi
}
php_install() {
  local j="$H/qa-php.json" e="$H/qa-php.err" c
  install -m 600 -o "$U" "$PW_FILE" "$H/.qa-pw"
  printf '\n--- php-install: %s remote install php --json (sudo por PTY)\n' "$BIN"
  timeout "$T" runuser -u "$U" -- env HOME="$H" LANG=C.UTF-8 MAKEFLAGS=-j2 MISE_JOBS=2 script -qec "sudo -S -p '' -v < $H/.qa-pw >/dev/null 2>&1 || exit 1; exec zsh -lc 'exec $BIN remote install php --json' >$j 2>$e" /dev/null </dev/null >/dev/null 2>&1
  c=$?
  rm -f "$H/.qa-pw"
  mv -f "$j" "$OUT/php-install.json" 2>/dev/null || true
  mv -f "$e" "$OUT/php-install.err" 2>/dev/null || true
  printf 'codigo %s\n' "$c"
  head -c 700 "$OUT/php-install.json" 2>/dev/null
  printf '\n'
  if [ "$c" = 0 ] && json_ok "$OUT/php-install.json" && checks_ok "$OUT/php-install.json"; then ok php-install; else bad php-install; fi
}
stackver() {
  local n=$1 b=$2 p=$3
  if timeout 180 runuser -u "$U" -- env HOME="$H" TERM=dumb zsh -lc "$b --version" </dev/null >"$OUT/$n.out" 2>&1 && grep -Eq "$p" "$OUT/$n.out"; then
    head -n 1 "$OUT/$n.out"
    ok "$n"
    return
  fi
  cat "$OUT/$n.out" 2>/dev/null
  timeout 60 runuser -u "$U" -- env HOME="$H" zsh -lc "command -v $b; mise ls 2>/dev/null | head -n 8" 2>&1 | head -n 10
  bad "$n"
}

phase_main() {
  sec ambiente
  . /etc/os-release
  printf 'SO=%s %s\narch=%s\npid1=%s\n' "$PRETTY_NAME" "$VERSION_ID" "$(uname -m)" "$(cat /proc/1/comm)"
  chk binario install -m 755 /opt/setupvibe "$BIN"
  chk versao "$BIN" --version
  sec "chave efemera (so no convidado)"
  chk apt-update apt-get update -qq
  chk ssh-cliente apt-get install -y -qq --no-install-recommends openssh-client
  chk chave-gerada ssh-keygen -q -t ed25519 -N '' -C setupvibe-remote-qa -f "$KEY"
  PW=$(head -c 32 /dev/urandom | base64)
  printf '%s' "$PW" >"$PW_FILE"
  chmod 600 "$PW_FILE"
  if [ ${#PW} -ge 40 ]; then ok senha-gerada; else bad senha-gerada; fi
  sec "remote init 1"
  init_run init1
  chk laboratorio apt-get install -y -qq --no-install-recommends sudo openssh-server jq util-linux
  check_init init1 "$RC"
  sec "conta e privilegios"
  chk usuario sh -c 'id "$1" >/dev/null && test -d "/home/$1" && id -nG "$1" | tr " " "\n" | grep -qx sudo' sh "$U"
  id -u "$U" >"$OUT/uid" 2>/dev/null || true
  check_sudo sudo
  chk sudo-regras visudo -c
  check_key chave
  sec "ferramentas da base"
  login git 'git --version'
  login mise 'mise --version'
  chk zsh zsh --version
  login starship 'starship --version'
  chk tailscale sh -c 'command -v tailscale && tailscale version'
  chk tailscale-servico sh -c 'command -v tailscaled || test -e /lib/systemd/system/tailscaled.service'
  login shell 'command -v git >/dev/null && command -v mise >/dev/null && command -v starship >/dev/null'
  chk shell-zsh sh -c '[ "$(basename "$(getent passwd "$1" | cut -d: -f7)")" = zsh ]' sh "$U"
  sec "SSH real e doctor"
  ssh_check ssh-key
  doctor doctor-ssh
  sec "remote init 2 (idempotencia)"
  printf '%s\n' '# setupvibe-qa: linha preservada' >>"$H/.ssh/authorized_keys"
  chown "$U:$U" "$H/.ssh/authorized_keys"
  init_run init2
  check_init init2 "$RC"
  chk uid-preservado sh -c '[ "$(id -u "$1")" = "$(cat "$2")" ]' sh "$U" "$OUT/uid"
  check_key chave-sem-duplicata
  chk linha-preservada grep -qxF '# setupvibe-qa: linha preservada' "$H/.ssh/authorized_keys"
  ssh_check ssh-key-2
  sec "instalacao de stack"
  install_item node-plano node --dry-run
  install_item node-install node
  json_ok "$OUT/node-install.json" && checks_ok "$OUT/node-install.json" && : >"$OUT/node-ok"
  stackver node-versao node '^v[0-9]+\.'
  if [ "${QA_PHP:-0}" = 1 ]; then
    php_install
    stackver php-versao php '^PHP [0-9]+\.'
  else
    skp php-install "use --php para executar"
    skp php-versao "use --php para executar"
  fi
  sec "sigilo da senha"
  hits=$(grep -rIlF -f "$PW_FILE" "$OUT" "$H/.setupvibe" /root/.setupvibe /var/log 2>/dev/null || true)
  if [ -z "$hits" ]; then ok senha-oculta; else
    printf '%s\n' "$hits"
    bad senha-oculta
  fi
  : >"$OUT/main-done"
}

phase_after() {
  [ -s "$PW_FILE" ] && PW=$(cat "$PW_FILE")
  sec "estado apos reiniciar o container"
  chk pos-usuario sh -c 'id "$1" >/dev/null && [ "$(id -u "$1")" = "$(cat "$2")" ]' sh "$U" "$OUT/uid"
  check_sudo pos-sudo
  check_key pos-chave
  chk pos-linha-preservada grep -qxF '# setupvibe-qa: linha preservada' "$H/.ssh/authorized_keys"
  login pos-shell 'command -v git >/dev/null && command -v mise >/dev/null'
  chk pos-shell-zsh sh -c '[ "$(basename "$(getent passwd "$1" | cut -d: -f7)")" = zsh ]' sh "$U"
  login pos-git 'git --version'
  login pos-mise 'mise --version'
  chk pos-tailscale sh -c 'command -v tailscale && tailscale version'
  if [ -f "$OUT/node-ok" ]; then stackver pos-node node '^v[0-9]+\.'; else skp pos-node "Node nao instalado"; fi
  doctor pos-doctor
}

if [ -f "$OUT/main-done" ]; then phase_after; else phase_main; fi
printf '\nRESUMO aprovados=%s reprovados=%s pulados=%s\n' "$pass" "$fails" "$skips"
[ "$fails" -eq 0 ]
GUEST
)

printf 'QA remoto do SetupVibe\n  binário: %s\n  sha256:  %s\n  distro:  %s\n  docker:  %s\n\n' \
  "$BIN" "$(sha256sum "$BIN" | awk '{print $1}')" "$DISTRO" "$("$DOCKER" --version 2>/dev/null)"
plat=()
[ -n "${QA_PLATFORM:-}" ] && plat=(--platform "$QA_PLATFORM")

NAME=$("$DOCKER" create -i \
  --cpus "${QA_CPUS:-2}" --memory "${QA_MEMORY:-3g}" \
  -e QA_PHP="$PHP" -e QA_TIMEOUT="${QA_TIMEOUT:-1800}" \
  -e MAKEFLAGS=-j2 -e MISE_JOBS=2 "${plat[@]}" \
  -v "$BIN:/opt/setupvibe:ro" "$DISTRO" bash -s) || die "falha ao criar o container"
trap '[ "$KEEP" = 1 ] || "$DOCKER" rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
printf 'Container de QA: %s\n' "$NAME"
printf '%s' "$GUEST" | "$DOCKER" start -ai "$NAME"
main_code=${PIPESTATUS[1]}

p=0
v=0
[ -z "$("$DOCKER" port "$NAME" 2>/dev/null)" ] && p=1
[ "$("$DOCKER" inspect -f '{{.HostConfig.Privileged}}' "$NAME" 2>/dev/null)" = false ] && v=1
printf 'RESULT sem-porta-publicada %s\nRESULT sem-privilegio %s\n' "$((1 - p))" "$((1 - v))"

after_code=1
if [ "$main_code" = 0 ]; then
  printf '\n===== reinício do container =====\n'
  printf '%s' "$GUEST" | "$DOCKER" start -ai "$NAME"
  after_code=${PIPESTATUS[1]}
else
  printf '\nSegunda sessão pulada: a primeira reprovou (código %s).\n' "$main_code"
fi

printf '\n===== resultado =====\nprimeira sessão: %s\nsegunda sessão: %s\nisolamento: %s\n' \
  "$main_code" "$after_code" "$((p * v))"
if [ "$main_code" = 0 ] && [ "$after_code" = 0 ] && [ "$p" = 1 ] && [ "$v" = 1 ]; then
  printf 'QA remoto aprovado.\n'
  exit 0
fi
printf 'QA remoto reprovado.\n'
exit 1
