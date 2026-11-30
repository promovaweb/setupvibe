export interface LinuxAccount {
  name: string;
  uid: number;
  gid: number;
  gecos: string;
  home: string;
  shell: string;
}

/** Descarta o campo de senha antes de expor os dados ao CLI ou à TUI. */
export function parseAccounts(passwd: string): LinuxAccount[] {
  return passwd.split("\n").flatMap((line) => {
    const [name, , uid, gid, gecos, home, shell] = line.split(":");
    if (!name || !uid || !gid || !/^\d+$/.test(uid) || !/^\d+$/.test(gid) || shell === undefined || home === undefined) return [];
    return [{ name, uid: Number(uid), gid: Number(gid), gecos: gecos ?? "", home, shell }];
  });
}
