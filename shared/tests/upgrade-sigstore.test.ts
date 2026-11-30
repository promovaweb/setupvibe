import { expect, test } from "bun:test";
import { verifySignature } from "../commands/maintenance.ts";

test("upgrade exige o bundle para tags assinadas e reconhece as doze pré-releases antigas", async () => {
  const paths: string[] = [];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
    paths.push(new URL(request.url).pathname);
    return new Response(null, { status: 404 });
  } });
  try {
    const base = server.url.origin;
    expect(await verifySignature(base, "somas", "2.0.0-dev.12", process.execPath)).toBe("skipped");
    expect(paths).toEqual([]);
    expect(await verifySignature(base, "somas", "2.0.0-dev.13", process.execPath)).toBe("invalid");
    expect(paths).toEqual(["/SHA256SUMS.sigstore.json"]);
  } finally { server.stop(true); }
});
