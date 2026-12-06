#!/bin/sh
# SetupVibe 2 one-line installer for macOS and Linux.
#
#   curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh
#   curl -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh -s -- server auto --user deploy
#   curl -fsSL .../install.sh | sh -s -- --edition server auto --manager
#
# Reads the current version from version.json on the v2 branch, downloads the
# binary for this system from the GitHub Release, verifies it against the
# release SHA256SUMS and installs it to ~/.local/bin (or /usr/local/bin as
# root). Any remaining arguments are passed to the installed binary.
#
# Environment: SETUPVIBE_EDITION (remote|desktop|server|omarchy), SETUPVIBE_CHANNEL
# (stable|beta), SETUPVIBE_VERSION (versão exata), SETUPVIBE_INSTALL_DIR, SETUPVIBE_INSTALL_DRY_RUN=1 (print the
# URLs and exit).
set -eu

RAW_BASE="https://raw.githubusercontent.com/promovaweb/setupvibe/v2"
RELEASES_BASE="https://github.com/promovaweb/setupvibe/releases/download"
WORKFLOW="https://github.com/promovaweb/setupvibe/.github/workflows/v2.yml"
# Message constant: first tag built with the keyless Sigstore signature.
SIGNED_MIN_VERSION="2.0.0-dev.13"

edition="${SETUPVIBE_EDITION:-}"
channel="${SETUPVIBE_CHANNEL:-stable}"

if [ "${1:-}" = "--edition" ]; then
  edition="${2:-}"
  shift 2 || { echo "setupvibe: --edition needs remote, desktop, server or omarchy" >&2; exit 2; }
fi

bin="setupvibe"
case "$edition" in
  "" | remote | desktop | server | omarchy) ;;
  *) echo "setupvibe: unknown edition '$edition' (use remote, desktop, server or omarchy)" >&2; exit 2 ;;
esac

case "$(uname -s)" in
  Linux) os="linux" ;;
  Darwin) os="darwin" ;;
  *) echo "setupvibe: unsupported operating system $(uname -s); on Windows use install.ps1" >&2; exit 11 ;;
esac
if { [ "$edition" = "remote" ] || [ "$edition" = "server" ] || [ "$edition" = "omarchy" ]; } && [ "$os" != "linux" ]; then
  echo "setupvibe: the $edition edition runs on Linux only" >&2
  exit 11
fi
if [ "$edition" = remote ] || [ "${1:-}" = remote ]; then
  distro=$(if [ "$os" = linux ] && [ -r /etc/os-release ]; then . /etc/os-release; printf '%s' "${ID:-}"; fi)
  case "$distro" in
    debian|ubuntu) ;;
    *) echo "setupvibe: a edição Remote requer Debian ou Ubuntu" >&2; exit 11 ;;
  esac
fi

case "$(uname -m)" in
  x86_64 | amd64) arch="x64" ;;
  aarch64 | arm64) arch="arm64" ;;
  *) echo "setupvibe: unsupported architecture $(uname -m)" >&2; exit 11 ;;
esac

if [ "$(id -u)" = "0" ]; then
  default_dir="/usr/local/bin"
else
  default_dir="$HOME/.local/bin"
fi
install_dir="${SETUPVIBE_INSTALL_DIR:-$default_dir}"

fetch() {
  curl --proto '=https' --tlsv1.2 -fsSL --retry 3 --connect-timeout 10 "$@"
}

# Tags v2.0.0-dev.1 to v2.0.0-dev.12 were built before the signing step and
# never published SHA256SUMS.sigstore.json. Every other tag must bring it.
legacy_version() {
  case "$1" in
    2.0.0-dev.1|2.0.0-dev.2|2.0.0-dev.3|2.0.0-dev.4|2.0.0-dev.5|2.0.0-dev.6) return 0 ;;
    2.0.0-dev.7|2.0.0-dev.8|2.0.0-dev.9|2.0.0-dev.10|2.0.0-dev.11|2.0.0-dev.12) return 0 ;;
  esac
  return 1
}

case "$channel" in
  stable|beta) ;;
  *) echo "setupvibe: use o canal stable ou beta" >&2; exit 2 ;;
esac
version=${SETUPVIBE_VERSION:-}
if [ -z "$version" ]; then
  version=$(fetch "$RAW_BASE/version.json" | tr -d '\n' | sed -n "s/.*\"$channel\"[^{]*{[^}]*\"version\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p")
  if [ -z "$version" ]; then
    echo "setupvibe: could not read the $channel version from $RAW_BASE/version.json" >&2
    exit 5
  fi
fi
case "$version" in
  *[!0-9A-Za-z.-]*|'') echo "setupvibe: versão inválida" >&2; exit 2 ;;
esac
if ! printf '%s\n' "$version" | grep -Eq '^2[.][0-9]+[.][0-9]+(-[0-9A-Za-z]+([.-][0-9A-Za-z]+)*)?$'; then
  echo "setupvibe: versão inválida" >&2; exit 2
fi

asset="$bin-$os-$arch"
url="$RELEASES_BASE/v$version/$asset"
sums="$RELEASES_BASE/v$version/SHA256SUMS"

if [ "${SETUPVIBE_INSTALL_DRY_RUN:-}" = "1" ]; then
  printf 'version=%s\nbinary=%s\nchecksums=%s\ninstall=%s/%s\n' "$version" "$url" "$sums" "$install_dir" "$bin"
  exit 0
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT INT TERM

echo "Downloading $bin $version for $os-$arch..." >&2
fetch -o "$tmp/$asset" "$url"
fetch -o "$tmp/SHA256SUMS" "$sums"

# Releases built by CI carry a keyless Sigstore signature of SHA256SUMS. With
# cosign installed, a signed tag must bring a bundle that proves the exact tag
# and the release workflow before the executable can be moved into place. A
# missing bundle is an error, never a silent fallback to the bare checksum.
if command -v cosign >/dev/null 2>&1; then
  if legacy_version "$version"; then
    echo "setupvibe: $version predates the Sigstore signature introduced in v$SIGNED_MIN_VERSION; verifying the SHA-256 checksum only" >&2
  else
    if ! fetch -o "$tmp/SHA256SUMS.sigstore.json" "$sums.sigstore.json"; then
      echo "setupvibe: $version publishes a Sigstore signature of SHA256SUMS, but $sums.sigstore.json could not be downloaded" >&2
      exit 1
    fi
    if ! cosign verify-blob --bundle "$tmp/SHA256SUMS.sigstore.json" \
      --certificate-identity "$WORKFLOW@refs/tags/v$version" \
      --certificate-oidc-issuer https://token.actions.githubusercontent.com \
      "$tmp/SHA256SUMS" >/dev/null 2>&1; then
      echo "setupvibe: the Sigstore signature of SHA256SUMS does not match the tag v$version and the SetupVibe release workflow" >&2
      exit 1
    fi
    echo "Signature of SHA256SUMS verified with cosign for v$version." >&2
  fi
fi

expected=$(sed -n "s/^\([0-9a-fA-F]\{64\}\)[[:space:]]\{1,\}\*\{0,1\}\(\.\/\)\{0,1\}$asset\$/\1/p" "$tmp/SHA256SUMS")
if [ -z "$expected" ]; then
  echo "setupvibe: $asset is not listed in SHA256SUMS" >&2
  exit 1
fi
if command -v sha256sum >/dev/null 2>&1; then
  actual=$(sha256sum "$tmp/$asset" | cut -d' ' -f1)
else
  actual=$(shasum -a 256 "$tmp/$asset" | cut -d' ' -f1)
fi
if [ "$actual" != "$expected" ]; then
  echo "setupvibe: checksum mismatch for $asset (expected $expected, got $actual)" >&2
  exit 1
fi

mkdir -p "$install_dir"
chmod 0755 "$tmp/$asset"
mv "$tmp/$asset" "$install_dir/$bin"
if [ "$edition" = "server" ]; then
  link="$install_dir/setupvibe-server"
  if [ -d "$link" ]; then
    echo "setupvibe: cannot create $link because it is a directory" >&2
    exit 1
  fi
  ln -sfn "$bin" "$link"
fi
if [ "$os" = "darwin" ]; then
  xattr -d com.apple.quarantine "$install_dir/$bin" 2>/dev/null || true
fi
echo "Installed $install_dir/$bin ($version)." >&2

case ":$PATH:" in
  *":$install_dir:"*) ;;
  *) echo "Add $install_dir to PATH, or run $install_dir/$bin directly." >&2 ;;
esac

if [ "$#" -gt 0 ]; then
  case "$1" in
    remote | desktop | server | omarchy) ;;
    *) if [ -n "$edition" ]; then set -- "$edition" "$@"; fi ;;
  esac
  exec "$install_dir/$bin" "$@"
fi
