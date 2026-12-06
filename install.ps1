# SetupVibe 2 one-line installer for Windows.
#
#   irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
#   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) desktop auto
#
# Reads the current version from version.json on the v2 branch, downloads
# setupvibe-windows-x64.exe from the GitHub Release, verifies it against the
# release SHA256SUMS and installs it to %LOCALAPPDATA%\Programs\SetupVibe,
# added to the user PATH. Remaining arguments go to the installed binary.
#
# Environment: SETUPVIBE_CHANNEL (stable|beta), SETUPVIBE_VERSION (versão exata), SETUPVIBE_INSTALL_DRY_RUN=1.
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

if ($args.Count -gt 0) {
  & $target @args
  exit $LASTEXITCODE
}
