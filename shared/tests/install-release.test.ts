import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const version = "2.0.0-dev.35";

test.skipIf(process.platform === "win32")("instalador fixa a release, verifica o checksum e preserva o executável em caso de falha", () => {
  const dir = mkdtempSync(join(tmpdir(), "sv-installer-"));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const target = join(dir, "install");
  const script = join(import.meta.dir, "../../install.sh");
  const binary = "#!/bin/sh\nprintf 'versao-de-teste\\n'\n";
  const os = process.platform === "darwin" ? "darwin" : "linux";
  const asset = "setupvibe-" + os + "-" + process.arch;
  const hash = createHash("sha256").update(binary).digest("hex");
  const env = { ...process.env, PATH: bin + ":" + process.env.PATH, FIXTURES: dir,
    SETUPVIBE_VERSION: version, SETUPVIBE_INSTALL_DIR: target, SETUPVIBE_INSTALL_DRY_RUN: "0" };
  const run = (overrides = {}) => Bun.spawnSync(["sh", script], { env: { ...env, ...overrides } });
  try {
    writeFileSync(join(bin, "curl"), `#!/bin/sh
dest=
while [ "$#" -gt 1 ]; do
  if [ "$1" = -o ]; then dest=$2; shift; fi
  shift
done
case "$1" in
  https://github.com/promovaweb/setupvibe/releases/download/v"$SETUPVIBE_VERSION"/*)
    cp "$FIXTURES/\${1##*/}" "$dest" ;;
  *) exit 99 ;;
esac
`, { mode: 0o755 });
    writeFileSync(join(dir, asset), binary);
    const sums = join(dir, "SHA256SUMS");
    writeFileSync(sums, hash + "  " + asset + "\n");
    expect(run().exitCode).toBe(0);
    expect(readFileSync(join(target, "setupvibe"), "utf8")).toBe(binary);
    writeFileSync(join(dir, asset), "incompleto");
    expect(run().exitCode).toBe(1);
    expect(readFileSync(join(target, "setupvibe"), "utf8")).toBe(binary);
    expect(run({ SETUPVIBE_VERSION: "../invalida" }).exitCode).toBe(2);
    expect(run({ SETUPVIBE_CHANNEL: "qualquer" }).exitCode).toBe(2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
