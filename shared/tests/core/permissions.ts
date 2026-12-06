/**
 * Test helpers that check vault and folder permissions through the file
 * system, independently of doctor. On Windows they read and write the ACL
 * with Windows PowerShell; elsewhere they use the POSIX mode.
 */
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
  if (result.exitCode !== 0) throw new Error(result.stderr.toString() || "Failed to access the test ACL.");
}

/** ACL scripts, exported for the PowerShell syntax check. */
export const PRIVATE_DIR_SCRIPT = `
  $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl = [System.Security.AccessControl.DirectorySecurity]::new()
  $acl.SetAccessRuleProtection($true, $false)
  $rule = [System.Security.AccessControl.FileSystemAccessRule]::new($sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow')
  $acl.AddAccessRule($rule)
  [IO.Directory]::SetAccessControl($env:SETUPVIBE_TEST_ACL_PATH, $acl)
`;
export const PRIVATE_FILE_SCRIPT = `
  $acl = [IO.File]::GetAccessControl($env:SETUPVIBE_TEST_ACL_PATH)
  $sid = [System.Security.Principal.SecurityIdentifier]
  $allowed = @([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
  if ($allowed -notcontains $acl.GetOwner($sid).Value) { throw 'Unexpected owner' }
  foreach ($rule in $acl.GetAccessRules($true, $true, $sid)) {
    if ($rule.AccessControlType -eq 'Allow' -and $allowed -notcontains $rule.IdentityReference.Value) {
      throw "Unexpected access: $($rule.IdentityReference.Value) $($rule.FileSystemRights)"
    }
  }
`;

/** Simulates a private profile even when the TEMP of the Windows runner is shared. */
export function privateTempDir(prefix: string) {
  const path = mkdtempSync(join(tmpdir(), prefix));
  if (process.platform !== "win32") return path;
  try {
    windowsAcl(path, PRIVATE_DIR_SCRIPT);
    return path;
  } catch (error) {
    rmSync(path, { recursive: true, force: true });
    throw error;
  }
}

/** The file must be private to the account. On Windows, SYSTEM and Administrators may also access it. */
export function expectPrivateFile(path: string) {
  if (process.platform !== "win32") {
    expect(statSync(path).mode & 0o777).toBe(0o600);
    return;
  }
  windowsAcl(path, PRIVATE_FILE_SCRIPT);
}

/** Grants read access to other accounts, only on the disposable folder of the doctor test. */
export function grantPublicRead(directory: string) {
  if (process.platform !== "win32") {
    chmodSync(directory, 0o755);
    return;
  }
  const result = Bun.spawnSync(["icacls.exe", directory, "/grant", "*S-1-1-0:(OI)(CI)R"]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
}
