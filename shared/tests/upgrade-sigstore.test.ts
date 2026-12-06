/** upgrade requires the Sigstore bundle of every signed tag (install.sh and install.ps1 follow the same rule). */
import { expect, test } from "bun:test";
import { verifySignature } from "../commands/maintenance.ts";
import { cosignVerifyArgv } from "../repo.ts";

// SPECSFY: SPEC-0006 AC-007 US-003 FR-003 NFR-001
// SPECSFY: SPEC-0010 AC-006 US-002 FR-002 NFR-001
// SPECSFY: SPEC-0023 AC-002 US-001 FR-001
test("upgrade requires the bundle for signed tags and recognizes the twelve older pre-releases", async () => {
  const paths: string[] = [];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
    paths.push(new URL(request.url).pathname);
    return new Response(null, { status: 404 });
  } });
  try {
    const base = server.url.origin;
    expect(await verifySignature(base, "sums", "2.0.0-dev.12", process.execPath)).toBe("skipped");
    expect(paths).toEqual([]);
    expect(await verifySignature(base, "sums", "2.0.0-dev.13", process.execPath)).toBe("invalid");
    expect(paths).toEqual(["/SHA256SUMS.sigstore.json"]);
  } finally { server.stop(true); }
});

// SPECSFY: SPEC-0006 AC-007 US-003 FR-003 NFR-001
// SPECSFY: SPEC-0010 AC-006 US-002 FR-002 NFR-001
test("without cosign the signature is skipped", async () => {
  expect(await verifySignature("https://example.invalid", "", "2.0.0-dev.43", null)).toBe("skipped");
});

// SPECSFY: SPEC-0006 AC-007 US-003 FR-003 NFR-001
// SPECSFY: SPEC-0023 AC-001 US-001 FR-001 NFR-002
// SPECSFY: SPEC-0010 AC-006 US-002 FR-002 NFR-001
test("the cosign command pins the release workflow at the exact tag", () => {
  expect(cosignVerifyArgv("/t/SHA256SUMS", "/t/b.json", "2.0.0-dev.43")).toEqual([
    "cosign", "verify-blob", "--bundle", "/t/b.json",
    "--certificate-identity", "https://github.com/promovaweb/setupvibe/.github/workflows/v2.yml@refs/tags/v2.0.0-dev.43",
    "--certificate-oidc-issuer", "https://token.actions.githubusercontent.com", "/t/SHA256SUMS",
  ]);
});
