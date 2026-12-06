/**
 * Exercises the optional Sigstore check of both installers with offline
 * fixtures: missing bundle, exact tag identity, the Actions issuer, the
 * unsigned legacy tags and the checksum-only install without cosign.
 */
import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(import.meta.dir, "../../install.sh");
const powershellScript = join(import.meta.dir, "../../install.ps1");
const workflow = "https://github.com/promovaweb/setupvibe/.github/workflows/v2.yml";
const issuer = "https://token.actions.githubusercontent.com";
const asset = "setupvibe-darwin-arm64";
const windowsAsset = "setupvibe-windows-x64.exe";
const binary = "#!/bin/sh\nprintf 'test-binary\\n'\n";
const windowsBinary = "MZ test-binary\r\n";

type Fixture = {
  dir: string;
  bin: string;
  target: string;
  fixtures: string;
  log: string;
  run: (env?: Record<string, string>) => { code: number; stdout: string; stderr: string };
};

function installer(options: { bundle?: boolean; hash?: string; cosign?: boolean } = {}): Fixture {
  const dir = mkdtempSync(join(tmpdir(), "sv-signature-"));
  const bin = join(dir, "bin");
  const target = join(dir, "target");
  const fixtures = join(dir, "fixtures");
  const log = join(dir, "cosign.log");
  mkdirSync(bin);
  mkdirSync(fixtures);
  const fake = (name: string, lines: string[]) => writeFileSync(join(bin, name), ["#!/bin/sh", ...lines].join("\n") + "\n", { mode: 0o755 });
  fake("uname", ['case "$1" in -s) echo Darwin;; -m) echo arm64;; esac']);
  fake("sw_vers", ["echo 13.2"]);
  writeFileSync(join(fixtures, asset), binary);
  writeFileSync(join(fixtures, windowsAsset), windowsBinary);
  const windowsHash = createHash("sha256").update(windowsBinary).digest("hex");
  writeFileSync(join(fixtures, "SHA256SUMS"), `${options.hash ?? createHash("sha256").update(binary).digest("hex")}  ${asset}\n${windowsHash}  ${windowsAsset}\n`);
  if (options.bundle !== false) writeFileSync(join(fixtures, "SHA256SUMS.sigstore.json"), '{"mediaType":"application/vnd.dev.sigstore.bundle+json"}\n');
  fake("curl", [
    'dest=',
    'while [ "$#" -gt 1 ]; do',
    '  if [ "$1" = "-o" ]; then dest=$2; shift; fi',
    '  shift',
    'done',
    'base="https://github.com/promovaweb/setupvibe/releases/download/v$SETUPVIBE_VERSION"',
    'case "$1" in',
    '  "$base/SHA256SUMS.sigstore.json"|"$base/SHA256SUMS"|"$base/"*) name=${1##*/} ;;',
    '  *) echo "unexpected $1" >&2; exit 99 ;;',
    'esac',
    '[ -f "$FIXTURES/$name" ] || { echo "missing fixture $name" >&2; exit 22; }',
    'cp "$FIXTURES/$name" "$dest"',
  ]);
  if (options.cosign !== false) {
    if (process.platform === "win32") {
      // The Windows runner has native PowerShell; the .cmd stub avoids depending on sh.
      writeFileSync(join(bin, "cosign.cmd"), `@echo off\r\necho %*>>"${log}"\r\nexit /b 0\r\n`);
    } else {
      fake("cosign", [
        'printf "%s\\n" "$*" >> "$COSIGN_LOG"',
        '[ "${COSIGN_MODE:-ok}" = "fail" ] && exit 1',
        'identity=; issuer=; bundle=',
        'while [ "$#" -gt 0 ]; do',
        '  case "$1" in',
        '    --certificate-identity) identity=$2; shift ;;',
        '    --certificate-oidc-issuer) issuer=$2; shift ;;',
        '    --bundle) bundle=$2; shift ;;',
        '  esac',
        '  shift',
        'done',
        '[ -n "$bundle" ] && [ -f "$bundle" ] || exit 1',
        '[ "$identity" = "$COSIGN_EXPECT_IDENTITY" ] || exit 1',
        '[ "$issuer" = "https://token.actions.githubusercontent.com" ] || exit 1',
        'exit 0',
      ]);
    }
  }
  const base = {
    ...process.env,
    PATH: bin + ":/usr/bin:/bin",
    FIXTURES: fixtures,
    COSIGN_LOG: log,
    SETUPVIBE_EDITION: "",
    SETUPVIBE_CHANNEL: "stable",
    SETUPVIBE_VERSION: "2.0.0-dev.36",
    SETUPVIBE_INSTALL_DIR: target,
    SETUPVIBE_INSTALL_DRY_RUN: "",
    COSIGN_EXPECT_IDENTITY: `${workflow}@refs/tags/v2.0.0-dev.36`,
  };
  return {
    dir, bin, target, fixtures, log,
    run: (env = {}) => {
      const result = Bun.spawnSync(["sh", script], { env: { ...base, ...env }, stdin: "ignore" });
      return { code: result.exitCode ?? -1, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
    },
  };
}

const installed = (fixture: Fixture) => existsSync(join(fixture.target, "setupvibe"));
const calls = (fixture: Fixture) => existsSync(fixture.log) ? readFileSync(fixture.log, "utf8") : "";

// SPECSFY: SPEC-0006 AC-004 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0023 AC-001 US-001 FR-001 NFR-002
test.skipIf(process.platform === "win32")("cosign checks the exact tag and the issuer before moving the executable", () => {
  const fixture = installer();
  try {
    const result = fixture.run();
    expect(result.stderr).not.toContain("could not be downloaded");
    expect(result.code).toBe(0);
    expect(installed(fixture)).toBe(true);
    expect(readFileSync(join(fixture.target, "setupvibe"), "utf8")).toBe(binary);
    expect(statSync(join(fixture.target, "setupvibe")).mode & 0o111).not.toBe(0);
    const call = calls(fixture);
    expect(call).toContain("--certificate-identity " + workflow + "@refs/tags/v2.0.0-dev.36");
    expect(call).toContain("--certificate-oidc-issuer " + issuer);
    expect(call).toContain("SHA256SUMS.sigstore.json");
    expect(result.stderr).toContain("Signature of SHA256SUMS verified with cosign for v2.0.0-dev.36.");
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
});

// SPECSFY: SPEC-0006 AC-005 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0023 AC-003 US-001 FR-001 NFR-002
test.skipIf(process.platform === "win32")("a missing bundle for a signed version fails without falling back to the checksum", () => {
  const fixture = installer({ bundle: false });
  try {
    const result = fixture.run();
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("publishes a Sigstore signature of SHA256SUMS");
    expect(result.stderr).toContain("SHA256SUMS.sigstore.json could not be downloaded");
    expect(installed(fixture)).toBe(false);
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
});

// SPECSFY: SPEC-0006 AC-005 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0023 AC-003 US-001 FR-001 NFR-002
test.skipIf(process.platform === "win32")("a signature for another tag or issuer is refused before installing", () => {
  const fixture = installer();
  try {
    const otherTag = fixture.run({ COSIGN_EXPECT_IDENTITY: `${workflow}@refs/tags/v2.0.0-dev.35` });
    expect(otherTag.code).toBe(1);
    expect(otherTag.stderr).toContain("does not match the tag v2.0.0-dev.36");
    expect(installed(fixture)).toBe(false);
    const forged = fixture.run({ COSIGN_MODE: "fail" });
    expect(forged.code).toBe(1);
    expect(forged.stderr).toContain("does not match the tag v2.0.0-dev.36");
    expect(installed(fixture)).toBe(false);
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
});

// SPECSFY: SPEC-0006 AC-006 US-002 FR-002
// SPECSFY: SPEC-0023 AC-002 US-001 FR-001
test.skipIf(process.platform === "win32")("tags dev.1 to dev.12 proceed without a bundle and check the hash", () => {
  for (const version of ["2.0.0-dev.1", "2.0.0-dev.10", "2.0.0-dev.12"]) {
    const fixture = installer({ bundle: false });
    try {
      const result = fixture.run({ SETUPVIBE_VERSION: version });
      expect(result.code).toBe(0);
      expect(result.stderr).toContain(`predates the Sigstore signature introduced in v2.0.0-dev.13`);
      expect(installed(fixture)).toBe(true);
      expect(calls(fixture)).toBe("");
    } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
  }
});

// SPECSFY: SPEC-0006 AC-006 US-002 FR-002
test.skipIf(process.platform === "win32")("every tag outside the closed list requires the bundle", () => {
  for (const version of ["2.0.0-dev.13", "2.0.0-dev.14", "2.0.0-dev.99", "2.0.0-beta.1", "2.0.0", "2.1.0"]) {
    const fixture = installer({ bundle: false });
    try {
      const result = fixture.run({ SETUPVIBE_VERSION: version, COSIGN_EXPECT_IDENTITY: `${workflow}@refs/tags/v${version}` });
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("could not be downloaded");
      expect(installed(fixture)).toBe(false);
    } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
  }
});

const noCosign = Bun.spawnSync(["sh", "-c", "PATH=/usr/bin:/bin command -v cosign"], { stdin: "ignore" }).exitCode !== 0;

test.skipIf(process.platform === "win32" || !noCosign)("without cosign the install relies on the hash and still refuses a mismatch", () => {
  const fixture = installer({ bundle: false, cosign: false });
  try {
    const path = fixture.bin + ":/usr/bin:/bin";
    const ok = fixture.run({ PATH: path });
    expect(ok.code).toBe(0);
    expect(ok.stderr).not.toContain("Signature of SHA256SUMS");
    expect(installed(fixture)).toBe(true);
    rmSync(join(fixture.target, "setupvibe"));
    const tampered = installer({ bundle: false, cosign: false, hash: "0".repeat(64) });
    try {
      const result = tampered.run({ PATH: path });
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("checksum mismatch");
      expect(installed(tampered)).toBe(false);
    } finally { rmSync(tampered.dir, { recursive: true, force: true }); }
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
});

// SPECSFY: SPEC-0006 AC-004 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0011 AC-012 US-004 FR-004
// SPECSFY: SPEC-0023 AC-002 US-001 FR-001
test("both installers share the closed legacy list, the exact identity and the issuer", () => {
  const shell = readFileSync(script, "utf8");
  const powershell = readFileSync(powershellScript, "utf8");
  for (const source of [shell, powershell]) {
    expect(source).toContain("2.0.0-dev.1");
    expect(source).toContain("2.0.0-dev.12");
    expect(source).toContain("2.0.0-dev.13");
    expect(source).toContain("--certificate-identity");
    expect(source).toContain("https://token.actions.githubusercontent.com");
    expect(source).toContain("@refs/tags/v$version");
  }
  expect(shell).not.toContain("--certificate-identity-regexp");
  expect(shell).not.toContain('"$sums.sigstore.json" 2>/dev/null');
  expect(shell).toContain("legacy_version()");
  expect(powershell).toContain("Get-Command cosign");
  expect(powershell).toContain("could not be downloaded");
  expect(powershell).toContain("Test-LegacyVersion");
  expect(powershell).toContain("[1-9]|1[0-2]");
});

const findPwsh = () => {
  const probe = process.platform === "win32" ? ["where", "pwsh"] : ["sh", "-c", "command -v pwsh"];
  const result = Bun.spawnSync(probe, { stdin: "ignore" });
  return result.exitCode === 0 ? (result.stdout.toString().trim().split(/\r?\n/)[0] ?? "") : "";
};
const pwsh = findPwsh();
const powershellTarget = (fixture: Fixture) => join(fixture.dir, "appdata", "Programs", "SetupVibe", "setupvibe.exe");

function runPowerShell(fixture: Fixture, options: { version?: string } = {}) {
  const version = options.version ?? "2.0.0-dev.36";
  const wrapper = join(fixture.dir, "run.ps1");
  const home = join(fixture.dir, "home");
  const appdata = join(fixture.dir, "appdata");
  mkdirSync(home, { recursive: true });
  mkdirSync(appdata, { recursive: true });
  const quote = (value: string) => value.replaceAll("'", "''");
  writeFileSync(wrapper, [
    "$ErrorActionPreference = 'Stop'",
    "$env:PROCESSOR_ARCHITECTURE = 'AMD64'",
    "$env:PROCESSOR_ARCHITEW6432 = ''",
    // A Linux or macOS pwsh has no registry: answer the Windows client check as Windows 11.
    "function Get-ItemPropertyValue { param([string]$Path, [string]$Name) if ($Name -eq 'ProductType') { 'WinNT' } else { '22631' } }",
    "$env:SETUPVIBE_EDITION = 'windows'",
    "$env:SETUPVIBE_CHANNEL = 'stable'",
    "$env:SETUPVIBE_INSTALL_DRY_RUN = ''",
    `$env:SETUPVIBE_VERSION = '${version}'`,
    `$env:LOCALAPPDATA = '${quote(appdata)}'`,
    `$env:HOME = '${quote(home)}'`,
    `$env:USERPROFILE = '${quote(home)}'`,
    `$fixtures = '${quote(fixture.fixtures)}'`,
    `$testBin = '${quote(fixture.bin)}'`,
    "$env:PATH = $testBin + [IO.Path]::PathSeparator + $env:PATH",
    "$verifier = Get-Command cosign -CommandType Application -ErrorAction Stop",
    "if ((Split-Path $verifier.Source -Parent) -ne $testBin) { throw 'The test verifier must come from the temporary folder.' }",
    "$savedUserPath = [Environment]::GetEnvironmentVariable('Path', 'User')",
    "function Invoke-WebRequest {",
    "  param([string]$Uri, [string]$OutFile, [switch]$UseBasicParsing)",
    "  $name = Split-Path $Uri -Leaf",
    "  $file = Join-Path $fixtures $name",
    "  if (-not (Test-Path $file)) { throw \"missing fixture $name\" }",
    "  Copy-Item $file $OutFile",
    "}",
    "try {",
    `  & '${quote(powershellScript)}'`,
    "  $installerCode = $LASTEXITCODE",
    "} catch {",
    "  [Console]::Error.WriteLine($_.Exception.Message)",
    "  $installerCode = 1",
    "} finally {",
    "  [Environment]::SetEnvironmentVariable('Path', $savedUserPath, 'User')",
    "}",
    "exit $installerCode",
  ].join("\n") + "\n");
  const result = Bun.spawnSync([pwsh, "-NoProfile", "-File", wrapper], {
    env: {
      ...process.env,
      HOME: home,
      USERPROFILE: home,
      COSIGN_LOG: fixture.log,
      COSIGN_EXPECT_IDENTITY: `${workflow}@refs/tags/v${version}`,
    },
    stdin: "ignore", timeout: 25_000,
  });
  return { code: result.exitCode ?? -1, output: result.stdout.toString() + result.stderr.toString() };
}

// SPECSFY: SPEC-0011 AC-012 US-004 FR-004
test.skipIf(!pwsh)("install.ps1 installs after checking the exact tag in a real pwsh", () => {
  const fixture = installer();
  try {
    const result = runPowerShell(fixture);
    expect(result.output).not.toContain("missing fixture");
    expect(result.code, result.output).toBe(0);
    const exe = powershellTarget(fixture);
    expect(existsSync(exe)).toBe(true);
    expect(readFileSync(exe, "utf8")).toBe(windowsBinary);
    const call = calls(fixture);
    expect(call).toContain("--certificate-identity " + workflow + "@refs/tags/v2.0.0-dev.36");
    expect(call).toContain("--certificate-oidc-issuer " + issuer);
    expect(result.output).toContain("Signature of SHA256SUMS verified with cosign for v2.0.0-dev.36.");
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
}, 30_000);

test.skipIf(!pwsh)("install.ps1 stops at a missing bundle before writing the executable", () => {
  const fixture = installer({ bundle: false });
  try {
    const result = runPowerShell(fixture);
    expect(result.output).not.toContain("missing fixture");
    expect(result.code).not.toBe(0);
    expect(result.output).toContain("publishes a Sigstore signature of SHA256SUMS");
    expect(result.output).toContain("SHA256SUMS.sigstore.json could not be downloaded");
    expect(existsSync(powershellTarget(fixture))).toBe(false);
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
}, 30_000);

test.skipIf(!pwsh)("install.ps1 keeps tags older than 2.0.0-dev.13 without a bundle", () => {
  const fixture = installer({ bundle: false });
  try {
    const result = runPowerShell(fixture, { version: "2.0.0-dev.12" });
    expect(result.code, result.output).toBe(0);
    expect(result.output).toContain("predates the Sigstore signature introduced in v2.0.0-dev.13");
    expect(existsSync(powershellTarget(fixture))).toBe(true);
    expect(calls(fixture)).toBe("");
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
}, 30_000);
