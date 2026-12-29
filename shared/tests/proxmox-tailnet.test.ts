import { describe, expect, test } from "bun:test";
import { tailnetAddress, throughTailnet } from "../proxmox/tailnet.ts";

const HOST = "pve.example.ts.net";
const missing = async () => { throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }); };
const never = async (): Promise<string[]> => { throw new Error("Tailscale must not be asked"); };
const init = { headers: { Accept: "application/json" }, tls: { rejectUnauthorized: false } };

describe("a name of the tailnet the system does not find", () => {
  test("uses the address of Tailscale and keeps the name, the port and the rule of the certificate", async () => {
    const sent = await throughTailnet(`https://${HOST}:8006/api2/json/version?a=1`, init, { system: missing, magic: async () => ["100.71.0.19"] });
    expect(sent.url).toBe("https://100.71.0.19:8006/api2/json/version?a=1");
    expect(sent.init).toEqual({ headers: { Accept: "application/json", Host: `${HOST}:8006` }, tls: { rejectUnauthorized: false, serverName: HOST } } as never);
  });

  test("a connection that checks the certificate checks it against the name", async () => {
    const sent = await throughTailnet(`https://${HOST}/`, { headers: {} } as { headers: Record<string, string>; tls?: { rejectUnauthorized: boolean } }, { system: missing, magic: async () => ["100.71.0.19"] });
    expect(sent.init.tls).toEqual({ serverName: HOST } as never);
  });

  test("changes nothing when the system finds it, or for a name outside the tailnet", async () => {
    const url = `https://${HOST}/`;
    expect(await throughTailnet(url, init, { system: async () => "100.71.0.19", magic: never })).toEqual({ url, init });
    for (const host of ["pve.example.com", "192.0.2.10", "ts.net.example.com"]) expect(await tailnetAddress(host, { system: missing, magic: never })).toBeNull();
  });

  test("refuses an address outside the range of Tailscale, and goes on as before when nobody answers", async () => {
    for (const address of ["203.0.113.9", "100.63.0.1", "100.128.0.1", "10.0.0.1"]) expect(await tailnetAddress(HOST, { system: missing, magic: async () => [address] })).toBeNull();
    expect(await tailnetAddress(HOST, { system: missing, magic: missing })).toBeNull();
  });
});
