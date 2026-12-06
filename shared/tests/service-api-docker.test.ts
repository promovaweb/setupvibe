/**
 * Docker routes of the API (spec 0031): data from a fake Engine on a Unix
 * socket, refusal without touching the socket when the access is off, and
 * an unavailable socket isolated from the rest of the API.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

const DOCKER_ROUTES = ["info", "containers", "services", "networks", "volumes", "images"];

describe("API Docker routes", () => {
  // SPECSFY: SPEC-0031 AC-007 US-002 FR-005 NFR-002
  test("AC-007 com o Docker habilitado lista contêineres com uso e volumes com o tamanho medido", async () => {
    const measured = Math.floor(Date.now() / 1000) - 120;
    fx = await startApiFixture({
      docker: true,
      engine: {
        containers: [{ id: "c1", name: "web", image: "nginx", state: "running" }, { id: "c2", name: "db", image: "postgres", state: "running" }],
        volumes: [{ name: "v1", size: 100 }, { name: "v2", size: 200 }, { name: "v3", size: 300 }],
      },
      seed: (db) => {
        const ts = Math.floor(Date.now() / 60_000) * 60;
        const insert = db.prepare("INSERT INTO container_samples (ts, container_id, name, image, state, cpu_pct, mem_used, mem_limit, net_rx_bps, net_tx_bps, blk_read_bps, blk_write_bps) VALUES (?, ?, ?, ?, 'running', ?, ?, 0, 0, 0, 0, 0)");
        insert.run(ts, "c1", "web", "nginx", 2.5, 1000);
        insert.run(ts, "c2", "db", "postgres", 7.5, 2000);
        const size = db.prepare("INSERT INTO size_measurements (measured_at, kind, name, path, size_bytes, duration_ms) VALUES (?, 'docker_volume', ?, NULL, ?, 5)");
        size.run(measured, "v1", 100);
        size.run(measured, "v2", 200);
        size.run(measured, "v3", 300);
      },
    });
    const containers = await fx.call("GET", "/api/v1/docker/containers");
    expect(containers.status).toBe(200);
    expect(containers.json.data).toHaveLength(2);
    for (const c of containers.json.data) for (const field of ["id", "name", "image", "state", "status", "ports", "cpu_percent", "mem_bytes"]) expect(c).toHaveProperty(field);
    expect(containers.json.data.find((c: { name: string }) => c.name === "web").cpu_percent).toBe(2.5);
    const volumes = await fx.call("GET", "/api/v1/docker/volumes");
    expect(volumes.status).toBe(200);
    expect(volumes.json.data).toHaveLength(3);
    for (const v of volumes.json.data) for (const field of ["name", "driver", "size_bytes", "size_measured_at"]) expect(v).toHaveProperty(field);
    expect(volumes.json.data.find((v: { name: string }) => v.name === "v2").size_bytes).toBe(200);
  });

  // SPECSFY: SPEC-0031 AC-008 US-002 FR-005 NFR-001
  test("AC-008 com o Docker desligado cada rota devolve 403 docker_disabled e o socket não recebe conexão", async () => {
    fx = await startApiFixture({ docker: false, engine: { containers: [] } });
    for (const route of DOCKER_ROUTES) {
      const reply = await fx.call("GET", `/api/v1/docker/${route}`);
      expect(reply.status).toBe(403);
      expect(reply.json.error.code).toBe("docker_disabled");
    }
    expect(fx.engine!.calls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0031 AC-009 US-002 FR-005 NFR-003
  test("AC-009 sem socket do Docker a rota devolve 503 docker_unavailable e o resto da API segue", async () => {
    fx = await startApiFixture({ docker: true, engine: false });
    const info = await fx.call("GET", "/api/v1/docker/info");
    expect(info.status).toBe(503);
    expect(info.json.error.code).toBe("docker_unavailable");
    expect(info.json.error.details.cause).toBe("ENOENT");
    const system = await fx.call("GET", "/api/v1/system");
    expect(system.status).toBe(200);
  });
});
