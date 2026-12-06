# SetupVibe 2 one-line installer for Windows.
#
#   irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) windows auto
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl system
#
# Reads the current version from version.json on the v2 branch, downloads
# setupvibe-windows-x64.exe from the GitHub Release, verifies it against the
# release SHA256SUMS and installs it to %LOCALAPPDATA%\Programs\SetupVibe,
# added to the user PATH. Remaining arguments go to the installed binary.
#
# The Windows and WSL editions need a Windows client, build 22621 or later;
# Windows Server is refused with exit code 11. Every other edition runs on its
# own system through install.sh.
#
# Environment: SETUPVIBE_EDITION (windows|wsl), SETUPVIBE_CHANNEL (stable|beta), SETUPVIBE_VERSION (versão exata), SETUPVIBE_INSTALL_DRY_RUN=1.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RawBase = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2'
$ReleasesBase = 'https://github.com/promovaweb/setupvibe/releases/download'
$Workflow = 'https://github.com/promovaweb/setupvibe/.github/workflows/v2.yml'
# Message constant: first tag built with the keyless Sigstore signature.
$SignedMinVersion = '2.0.0-dev.13'
$Channel = if ($env:SETUPVIBE_CHANNEL) { $env:SETUPVIBE_CHANNEL } else { 'stable' }

# Tags v2.0.0-dev.1 to v2.0.0-dev.12 were built before the signing step and
# never published SHA256SUMS.sigstore.json. Every other tag must bring it.
function Test-LegacyVersion([string]$Version) {
  return $Version -cmatch '^2\.0\.0-dev\.(?:[1-9]|1[0-2])$'
}

$editions = @('remote', 'macos', 'windows', 'wsl', 'omarchy', 'linux', 'server')
$edition = $env:SETUPVIBE_EDITION
$forward = @($args)
if ($forward.Count -gt 0 -and $forward[0] -eq '--edition') {
  if ($forward.Count -lt 2 -or -not $forward[1]) {
    [Console]::Error.WriteLine('setupvibe: --edition needs windows or wsl.')
    exit 2
  }
  $edition = $forward[1]
  $forward = @($forward | Select-Object -Skip 2)
}
# An edition given as the first argument wins over SETUPVIBE_EDITION.
$explicit = $forward.Count -gt 0 -and $editions -ccontains $forward[0]
if ($explicit) { $edition = $forward[0] }
if ($edition -and $editions -cnotcontains $edition) {
  [Console]::Error.WriteLine("setupvibe: unknown edition '$edition' (use windows or wsl).")
  exit 2
}
if ($edition -and $edition -cnotin @('windows', 'wsl')) {
  [Console]::Error.WriteLine("setupvibe: the $edition edition does not run on Windows; use install.sh on its system.")
  exit 11
}
# Both Windows editions need a client build; the check runs with or without an edition.
try {
  $product = Get-ItemPropertyValue 'HKLM:\SYSTEM\CurrentControlSet\Control\ProductOptions' ProductType
  $build = Get-ItemPropertyValue 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' CurrentBuildNumber
} catch {
  $product = 'unknown'
  $build = '0'
}
if ($product -ne 'WinNT' -or [int]$build -lt 22621) {
  [Console]::Error.WriteLine("setupvibe: the Windows and WSL editions need a Windows client, build 22621 or later (found $product $build).")
  exit 11
}
# Without an explicit edition, the chosen one goes in front of the forwarded command.
if ($edition -and -not $explicit -and $forward.Count -gt 0) { $forward = @($edition) + $forward }

$arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
if ($arch -ne 'AMD64') {
  # Write-Error would throw under ErrorActionPreference Stop and skip the exit code.
  [Console]::Error.WriteLine("SetupVibe supports Windows x64 only (found $arch).")
  exit 11
}

if ($Channel -notin @('stable', 'beta')) {
  Write-Error 'Use o canal stable ou beta.' -ErrorAction Continue
  exit 2
}
$version = $env:SETUPVIBE_VERSION
if (-not $version) {
  $manifest = Invoke-RestMethod -Uri "$RawBase/version.json" -UseBasicParsing
  $version = $manifest.channels.$Channel.version
  if (-not $version) {
    [Console]::Error.WriteLine("Could not read the $Channel version from $RawBase/version.json.")
    exit 5
  }
}
if ($version -cnotmatch '\A2\.[0-9]+\.[0-9]+(-[0-9A-Za-z]+([.-][0-9A-Za-z]+)*)?\z') {
  Write-Error 'Versão inválida.' -ErrorAction Continue
  exit 2
}

$asset = 'setupvibe-windows-x64.exe'
$url = "$ReleasesBase/v$version/$asset"
$sumsUrl = "$ReleasesBase/v$version/SHA256SUMS"
$dir = Join-Path $env:LOCALAPPDATA 'Programs\SetupVibe'
$target = Join-Path $dir 'setupvibe.exe'

if ($env:SETUPVIBE_INSTALL_DRY_RUN -eq '1') {
  "version=$version"; "binary=$url"; "checksums=$sumsUrl"; "install=$target"
  exit 0
}

$tmp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  Write-Host "Downloading setupvibe $version for windows-x64..."
  Invoke-WebRequest -Uri $url -OutFile (Join-Path $tmp $asset) -UseBasicParsing
  $sumsPath = Join-Path $tmp 'SHA256SUMS'
  Invoke-WebRequest -Uri $sumsUrl -OutFile $sumsPath -UseBasicParsing
  $sums = Get-Content -Raw -Path $sumsPath

  # With cosign installed, a signed tag must bring a bundle that proves the
  # exact tag and the release workflow. A missing bundle is an error, never a
  # silent fallback to the bare checksum.
  $cosign = Get-Command cosign -CommandType Application -ErrorAction SilentlyContinue
  if ($cosign) {
    if (Test-LegacyVersion $version) {
      Write-Host "$version predates the Sigstore signature introduced in v$SignedMinVersion; verifying the SHA-256 checksum only."
    } else {
      $bundle = Join-Path $tmp 'SHA256SUMS.sigstore.json'
      try {
        Invoke-WebRequest -Uri "$sumsUrl.sigstore.json" -OutFile $bundle -UseBasicParsing
      } catch {
        throw "$version publishes a Sigstore signature of SHA256SUMS, but $sumsUrl.sigstore.json could not be downloaded."
      }
      $identity = "$Workflow@refs/tags/v$version"
      $verification = & $cosign.Source verify-blob --bundle $bundle --certificate-identity $identity --certificate-oidc-issuer https://token.actions.githubusercontent.com $sumsPath 2>&1
      if ($LASTEXITCODE -ne 0) {
        throw "The Sigstore signature of SHA256SUMS does not match the tag v$version and the SetupVibe release workflow. $($verification | Out-String)"
      }
      Write-Host "Signature of SHA256SUMS verified with cosign for v$version."
    }
  }

  $line = ($sums -split "`n") | Where-Object { $_ -match "^([0-9a-fA-F]{64})\s+\*?(\./)?$([regex]::Escape($asset))\s*$" } | Select-Object -First 1
  if (-not $line) { throw "$asset is not listed in SHA256SUMS." }
  $expected = ($line -split '\s+')[0].ToLower()
  $actual = (Get-FileHash -Algorithm SHA256 (Join-Path $tmp $asset)).Hash.ToLower()
  if ($actual -ne $expected) { throw "Checksum mismatch for $asset (expected $expected, got $actual)." }

  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Move-Item -Force (Join-Path $tmp $asset) $target

  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (($userPath -split ';') -notcontains $dir) {
    [Environment]::SetEnvironmentVariable('Path', (@($dir) + ($userPath -split ';' | Where-Object { $_ })) -join ';', 'User')
    $env:Path = "$dir;$env:Path"
  }
  Write-Host "Installed $target ($version)."
} finally {
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}

if ($forward.Count -gt 0) {
  & $target @forward
  exit $LASTEXITCODE
}
