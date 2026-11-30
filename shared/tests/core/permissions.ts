/** Confere permissões do cofre pelo sistema de arquivos, independentemente do doctor. */
import { expect } from "bun:test";
import { chmodSync, statSync } from "node:fs";

/** A chave deve ser privada para a conta. No Windows, SYSTEM e Administradores também podem acessá-la. */
export function expectPrivateFile(path: string) {
  if (process.platform !== "win32") {
    expect(statSync(path).mode & 0o777).toBe(0o600);
    return;
  }

  const script = `
    $ErrorActionPreference = 'Stop'
    $acl = Get-Acl -LiteralPath $env:SETUPVIBE_TEST_ACL_PATH
    $sid = [System.Security.Principal.SecurityIdentifier]
    $allowed = @([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
    if ($allowed -notcontains $acl.GetOwner($sid).Value) { throw 'Unexpected owner' }
    foreach ($rule in $acl.GetAccessRules($true, $true, $sid)) {
      if ($rule.AccessControlType -eq 'Allow' -and $allowed -notcontains $rule.IdentityReference.Value) {
        throw "Unexpected access: $($rule.IdentityReference.Value) $($rule.FileSystemRights)"
      }
    }
  `;
  const result = Bun.spawnSync(["powershell.exe", "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], {
    env: { ...process.env, SETUPVIBE_TEST_ACL_PATH: path },
  });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}

/** Dá permissão de leitura a outras contas apenas na pasta descartável usada no teste do doctor. */
export function grantPublicRead(directory: string) {
  if (process.platform !== "win32") {
    chmodSync(directory, 0o755);
    return;
  }
  const result = Bun.spawnSync(["icacls.exe", directory, "/grant", "*S-1-1-0:(R)"]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}
