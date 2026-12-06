# SetupVibe 1 and the WSL edition

The WSL edition has no `migrate`. It manages WSL 2 and the distributions from the host; SetupVibe 1 leftovers belong to the edition that handles each side.

## Where each part lives

| What SetupVibe 1 left | Where | Who migrates it |
| --- | --- | --- |
| utilities, OpenSSH, Python and Node.js from `desktop.ps1` (Beta) and the WSL base | Windows host | `setupvibe windows migrate` |
| tools, shell and tmux from `desktop.sh` inside a distribution | Debian on WSL | `setupvibe remote migrate`, inside the distribution |
| `.wslconfig`, Windows features and firewall rules | Windows host | they stay as they are; the WSL `init` does not change them |

## On the Windows host

`{{bin}} system` shows the `SetupVibe 1` row when it finds the old installation and suggests `migrate`, which this edition does not have. Run the migration through the Windows edition:

```powershell
{{bin}} system --json   # data.setupvibe1 says what was found
setupvibe windows migrate --dry-run   # host migration plan
setupvibe windows migrate   # migrates the host
```

Afterward, go back to WSL with `setupvibe wsl` or save the edition with `setupvibe edition set wsl`.

## Inside a distribution

A distribution prepared by the SetupVibe 1 `desktop.sh` stays registered in WSL. To bring it to SetupVibe 2, install Remote in it from the host and run the migration inside the distribution:

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plan: Linux binary and Remote
{{bin}} distro provision Debian --user ana   # installs the binary and prepares Remote
{{bin}} distro shell Debian   # enters the distribution
```

Inside the distribution:

```bash
setupvibe remote migrate --dry-run   # Linux migration plan
setupvibe remote migrate   # migrates
```

## Copy before changing

To keep the distribution state before the migration, export it to a file and import the copy if you need to go back:

```powershell
{{bin}} distro export Debian D:\backup\debian-v1.tar   # full copy
{{bin}} distro import Debian-v1 D:\backup\debian-v1.tar --dir D:\WSL\Debian-v1   # restores under another name
```

## Limits

The host and distribution migrations follow the rules of the Windows and Remote editions; details are in `setupvibe windows --skill migration` and `setupvibe remote --skill migration`. Behavior on a machine that already ran SetupVibe 1 is confirmed only on a real machine.
