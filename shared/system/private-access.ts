/** Confere o modo POSIX ou as permissões nativas do Windows sem alterar o arquivo. */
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
$tipo = [System.Security.Principal.SecurityIdentifier]
$usuario = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$permitidos = @($usuario, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-0', 'S-1-3-4')
if ($acl.GetOwner($tipo).Value -notin $permitidos) { exit 3 }
foreach ($regra in $acl.GetAccessRules($true, $true, $tipo)) {
  if ($regra.AccessControlType -eq 'Allow' -and $regra.IdentityReference.Value -notin $permitidos) { exit 3 }
}
exit 0`;

export function privateAccess(path: string, expected: number) {
  let entry;
  try { entry = statSync(path, { throwIfNoEntry: false }); }
  catch { return { ok: false, missing: false, detail: "Não foi possível ler as permissões" }; }
  if (!entry) return { ok: false, missing: true, detail: "missing" };
  if (process.platform !== "win32") {
    const mode = entry.mode & 0o777;
    return { ok: mode === expected, missing: false, detail: mode.toString(8).padStart(3, "0") };
  }
  const powerShell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const result = spawnSync(powerShell, ["-NoProfile", "-NonInteractive", "-Command", aclScript], {
    env: { ...process.env, SETUPVIBE_ACL_PATH: path }, timeout: 5000, windowsHide: true, stdio: "ignore",
  });
  const detail = result.status === 0 ? "ACL privada" : result.status === 3 ? "ACL concede acesso a outra identidade" : "Falha ao consultar a ACL";
  return { ok: result.status === 0, missing: false, detail };
}
