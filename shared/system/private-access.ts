/**
 * Checks that a file or folder is private to the current account without
 * changing it.
 *
 * On Linux and macOS the POSIX mode must match `expected` exactly. On Windows
 * the ACL is read through Windows PowerShell: the owner and every Allow rule
 * must belong to the current user, SYSTEM, Administrators or the creator
 * identities. Exit code 3 of the script means another identity has access.
 */
import { statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const aclScript = `
$ErrorActionPreference = 'Stop'
$path = $env:SETUPVIBE_ACL_PATH
$acl = if ([IO.Directory]::Exists($path)) {
  [IO.Directory]::GetAccessControl($path)
} else {
  [IO.File]::GetAccessControl($path)
}
$sidType = [System.Security.Principal.SecurityIdentifier]
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$allowed = @($user, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
if ($acl.GetOwner($sidType).Value -notin $allowed) { exit 3 }
foreach ($rule in $acl.GetAccessRules($true, $true, $sidType)) {
  if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $allowed) { exit 3 }
}
exit 0`;

/** Result of a private access check. `detail` is the octal mode on POSIX systems. */
export interface PrivateAccess {
  ok: boolean;
  missing: boolean;
  detail: string;
}

/** The PowerShell script that reads the ACL; exported for the syntax check in the tests. */
export const PRIVATE_ACL_SCRIPT = aclScript;

export function privateAccess(path: string, expected: number): PrivateAccess {
  let entry;
  try { entry = statSync(path, { throwIfNoEntry: false }); }
  catch { return { ok: false, missing: false, detail: "permissions unreadable" }; }
  if (!entry) return { ok: false, missing: true, detail: "missing" };
  if (process.platform !== "win32") {
    const mode = entry.mode & 0o777;
    return { ok: mode === expected, missing: false, detail: mode.toString(8).padStart(3, "0") };
  }
  const powerShell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const result = spawnSync(powerShell, ["-NoProfile", "-NonInteractive", "-Command", aclScript], {
    env: { ...process.env, SETUPVIBE_ACL_PATH: path }, timeout: 5000, windowsHide: true, stdio: "ignore",
  });
  const detail = result.status === 0 ? "private ACL" : result.status === 3 ? "ACL grants access to another identity" : "ACL query failed";
  return { ok: result.status === 0, missing: false, detail };
}
