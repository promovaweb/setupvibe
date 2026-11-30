/** Confere permissões do cofre pelo sistema de arquivos, independentemente do doctor. */
import { expect } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function windowsAcl(path: string, script: string) {
  const shell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const command = Buffer.from("$ErrorActionPreference = 'Stop'\n" + script, "utf16le").toString("base64");
  const result = Bun.spawnSync([shell, "-NoProfile", "-NonInteractive", "-EncodedCommand", command], {
    env: { ...process.env, SETUPVIBE_TEST_ACL_PATH: path }, timeout: 5000,
  });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString() || "Falha ao acessar a ACL de teste.");
}

/** Simula um perfil privado mesmo quando o TEMP do runner Windows é compartilhado. */
export function privateTempDir(prefix: string) {
  const path = mkdtempSync(join(tmpdir(), prefix));
  if (process.platform !== "win32") return path;
  try {
    windowsAcl(path, `
      $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
      $acl = [System.Security.AccessControl.DirectorySecurity]::new()
      $acl.SetAccessRuleProtection($true, $false)
      $rule = [System.Security.AccessControl.FileSystemAccessRule]::new($sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow')
      $acl.AddAccessRule($rule)
      [IO.Directory]::SetAccessControl($env:SETUPVIBE_TEST_ACL_PATH, $acl)
    `);
    return path;
  } catch (error) {
    rmSync(path, { recursive: true, force: true });
    throw error;
  }
}

/** A chave deve ser privada para a conta. No Windows, SYSTEM e Administradores também podem acessá-la. */
export function expectPrivateFile(path: string) {
  if (process.platform !== "win32") {
    expect(statSync(path).mode & 0o777).toBe(0o600);
    return;
  }

  windowsAcl(path, `
    $acl = [IO.File]::GetAccessControl($env:SETUPVIBE_TEST_ACL_PATH)
    $sid = [System.Security.Principal.SecurityIdentifier]
    $allowed = @([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
    if ($allowed -notcontains $acl.GetOwner($sid).Value) { throw 'Unexpected owner' }
    foreach ($rule in $acl.GetAccessRules($true, $true, $sid)) {
      if ($rule.AccessControlType -eq 'Allow' -and $allowed -notcontains $rule.IdentityReference.Value) {
        throw "Unexpected access: $($rule.IdentityReference.Value) $($rule.FileSystemRights)"
      }
    }
  `);
}

/** Dá permissão de leitura a outras contas apenas na pasta descartável usada no teste do doctor. */
export function grantPublicRead(directory: string) {
  if (process.platform !== "win32") {
    chmodSync(directory, 0o755);
    return;
  }
  const result = Bun.spawnSync(["icacls.exe", directory, "/grant", "*S-1-1-0:(OI)(CI)R"]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}
