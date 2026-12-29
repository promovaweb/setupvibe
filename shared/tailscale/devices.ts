/**
 * The machines of the tailnet through the API (spec 0117, T036).
 *
 * `listDevices` is also the contract the spec 0118 uses: it reads the
 * machines with the stored credential each time, without a local copy, and
 * marks this machine by the stable node ID of `tailscale status --json`
 * (`Self.ID` against `nodeId`), falling back to the name and the first
 * tailnet address when no ID matches (S-004).
 *
 * Names and texts that come from the API are third party text: every
 * terminal control sequence is removed before they reach a screen. IDs go
 * into the URL path encoded, segment by segment.
 */
import { error } from "../core/app/errors.ts";
import { seg, type TailscaleApiClient } from "./api.ts";
import { tailscaleDeps } from "./manage.ts";

/** This machine as the local client sees it. */
export interface LocalSelf {
  id?: string;
  name?: string;
  ip?: string;
  /** MagicDNS suffix of the tailnet the client is in. */
  tailnet?: string;
  state?: string;
  tags?: string[];
}

/** One machine of the tailnet, as `tailscale devices --json` shows it. */
export interface NetworkDevice {
  /** Preferred node ID (`nodeId`), used in the API paths. */
  id: string;
  /** Legacy numeric ID. */
  legacyId: string;
  name: string;
  fqdn: string;
  hostname: string;
  tags: string[];
  user: string;
  /** Null when the machine is connected now. */
  lastSeen: string | null;
  connected: boolean;
  keyExpiry: string | null;
  keyExpiryDisabled: boolean;
  updateAvailable: boolean;
  authorized: boolean;
  addresses: string[];
  os: string;
  clientVersion: string;
  self: boolean;
}

/** Removes terminal control sequences and control characters from third party text. */
export function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?/g, "")
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\u001b[@-_]?/g, "")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "");
}

const list = (v: unknown) => (Array.isArray(v) ? v.map(cleanText).filter(Boolean) : []);
const date = (v: unknown) => (typeof v === "string" && v && !v.startsWith("0001-") ? cleanText(v) : null);

/** Reads this machine from the local client; an empty answer when the client cannot be read. */
export async function readLocalSelf(): Promise<LocalSelf> {
  try {
    const r = await tailscaleDeps.exec({ argv: ["tailscale", "status", "--json"], timeoutMs: 8000 });
    if (r.code) return {};
    const json = JSON.parse(r.stdout) as Record<string, any>;
    const self = (json.Self ?? {}) as Record<string, any>;
    const dns = String(self.DNSName ?? "").replace(/\.$/, "");
    const suffix = String(json.CurrentTailnet?.MagicDNSSuffix ?? "") || (dns.includes(".") ? dns.slice(dns.indexOf(".") + 1) : "");
    return {
      ...(self.ID ? { id: String(self.ID) } : {}),
      ...(self.HostName ? { name: String(self.HostName) } : {}),
      ...(Array.isArray(self.TailscaleIPs) && self.TailscaleIPs[0] ? { ip: String(self.TailscaleIPs[0]) } : {}),
      ...(suffix ? { tailnet: suffix.toLowerCase() } : {}),
      state: String(json.BackendState ?? ""),
      tags: Array.isArray(self.Tags) ? self.Tags.map(String) : [],
    };
  } catch {
    return {};
  }
}

/** Normalizes one device of the API. */
export function toDevice(raw: Record<string, any>): Omit<NetworkDevice, "self"> {
  const fqdn = cleanText(raw.name).replace(/\.$/, "");
  const connected = raw.connectedToControl === true;
  return {
    id: cleanText(raw.nodeId || raw.id),
    legacyId: cleanText(raw.id),
    name: fqdn.split(".")[0] || cleanText(raw.hostname),
    fqdn,
    hostname: cleanText(raw.hostname),
    tags: list(raw.tags),
    user: cleanText(raw.user),
    lastSeen: connected && !raw.lastSeen ? null : date(raw.lastSeen),
    connected,
    keyExpiry: date(raw.expires),
    keyExpiryDisabled: raw.keyExpiryDisabled === true,
    updateAvailable: raw.updateAvailable === true,
    authorized: raw.authorized === true,
    addresses: list(raw.addresses),
    os: cleanText(raw.os),
    clientVersion: cleanText(raw.clientVersion),
  };
}

export interface DevicesDeps {
  client: TailscaleApiClient;
  /** This machine; read from the local client when absent. */
  local?: LocalSelf;
}

/** The machines of the tailnet, with this machine marked (contract of spec 0118). */
export async function listDevices(deps: DevicesDeps): Promise<NetworkDevice[]> {
  const answer = await deps.client.getJson<{ devices?: Array<Record<string, any>> }>("/api/v2/tailnet/-/devices");
  const raw = Array.isArray(answer?.devices) ? answer.devices : [];
  const local = deps.local ?? (await readLocalSelf());
  const devices = raw.map(toDevice);
  const byId = local.id ? devices.some((d) => d.id === local.id || d.legacyId === local.id) : false;
  return devices.map((d) => ({
    ...d,
    self: byId ? d.id === local.id || d.legacyId === local.id : Boolean(local.name && local.ip && d.name.toLowerCase() === local.name.toLowerCase() && d.addresses[0] === local.ip),
  }));
}

/** Finds one machine by ID, name, full name or host name. */
export function resolveDevice(devices: NetworkDevice[], ref: string): NetworkDevice {
  const want = ref.trim().toLowerCase();
  if (!want) throw error.usage("Informe a máquina pelo nome ou pelo ID.");
  const byId = devices.filter((d) => d.id.toLowerCase() === want || d.legacyId.toLowerCase() === want);
  if (byId.length === 1) return byId[0]!;
  const byName = devices.filter((d) => [d.name, d.fqdn, d.hostname].some((n) => n.toLowerCase() === want));
  if (byName.length === 1) return byName[0]!;
  if (byName.length > 1) throw error.usage(`Mais de uma máquina se chama ${cleanText(ref)}. Use o ID: ${byName.map((d) => d.id).join(", ")}.`);
  throw error.notFound(`Nenhuma máquina da rede se chama ${cleanText(ref)}. Veja a lista com tailscale devices.`);
}

/** Approves a machine waiting for approval. */
export async function approveDevice(client: TailscaleApiClient, device: NetworkDevice): Promise<void> {
  await client.sendJson("POST", `/api/v2/device/${seg(device.id)}/authorized`, { authorized: true });
}

/** Turns the key expiry of a machine on or off. */
export async function setKeyExpiry(client: TailscaleApiClient, device: NetworkDevice, disabled: boolean): Promise<void> {
  await client.sendJson("POST", `/api/v2/device/${seg(device.id)}/key`, { keyExpiryDisabled: disabled });
}

/** Removes a machine from the tailnet. */
export async function removeDevice(client: TailscaleApiClient, device: NetworkDevice): Promise<void> {
  await client.sendJson("DELETE", `/api/v2/device/${seg(device.id)}`);
}
