/**
 * Ansible streaming engine, callback plugin, masking and cancellation (spec 0110, AC-006, AC-007, AC-010 and AC-013).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CALLBACK_NAME, CALLBACK_SOURCE, ensureCallback, parseCallbackLine, type AnsibleEvent } from "../ansible/callback";
import { Masker, runAnsible, streamAnsible, type AnsibleCall } from "../ansible/run";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

describe("callback plugin and ansible-core independence", () => {
  // SPECSFY: AC-013
  test("AC-013 writes the callback in ~/.setupvibe/ansible/callbacks with 0700/0600 and atomic idempotent updates", () => {
    const first = ensureCallback();
    expect(first.name).toBe(CALLBACK_NAME);
    expect(existsSync(first.file)).toBe(true);
    expect(statSync(first.dir).mode & 0o777).toBe(0o700);
    expect(statSync(first.file).mode & 0o777).toBe(0o600);
    expect(readFileSync(first.file, "utf8")).toBe(CALLBACK_SOURCE);
    expect(CALLBACK_SOURCE).toContain("CallbackBase");
    expect(CALLBACK_SOURCE).not.toContain("ansible.posix");

    const beforeStat = statSync(first.file);
    const second = ensureCallback();
    expect(second.file).toBe(first.file);
    expect(statSync(second.file).ino).toBe(beforeStat.ino);
    expect(statSync(second.file).mtimeMs).toBe(beforeStat.mtimeMs);
  });

  // SPECSFY: AC-013
  test("AC-013 sets callback env vars overriding ansible.cfg and never modifies any file of the project", async () => {
    const projectPath = await lab.registered();
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\nstdout_callback = yaml\ncallback_plugins = ./custom_cb\n");
    const before = lab.snapshot("infra");

    let seenCall: AnsibleCall | undefined;
    const events: AnsibleEvent[] = [];
    const lines = fixture("adhoc-run.jsonl").trim().split("\n");

    const res = await streamAnsible(
      "ansible",
      ["all", "-i", "inventory/producao", "-m", "command", "-a", "echo hello-from-adhoc"],
      { project: "infra", path: projectPath, environment: "producao" },
      {
        masker: new Masker(),
        onEvent: (event) => { events.push(event); },
      },
      lab.deps({
        env: { PATH: "/usr/bin", ANSIBLE_STDOUT_CALLBACK: "yaml", ANSIBLE_CALLBACK_PLUGINS: "/evil" },
        exec: async (call) => {
          seenCall = call;
          for (const line of lines) call.onStdoutLine?.(line);
          return { code: 0, stdout: lines.join("\n"), stderr: "" };
        },
      }),
    );

    expect(res.outcome).toBe("completed");
    expect(res.code).toBe(0);
    expect(events.map((e) => e.type)).toEqual(["play_start", "task_start", "host_result", "recap"]);
    expect(seenCall?.env.ANSIBLE_STDOUT_CALLBACK).toBe(CALLBACK_NAME);
    expect(seenCall?.env.ANSIBLE_CALLBACK_PLUGINS).toBe(ensureCallback().dir);
    expect(seenCall?.env.ANSIBLE_LOAD_CALLBACK_PLUGINS).toBe("1");
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-013
  test("AC-013 enforces timeout and reports timed_out while killing child processes", async () => {
    const projectPath = await lab.registered();
    const pidFile = lab.path("timeout-child.pid");
    const script = lab.write(
      "slow-ansible.sh",
      `#!/bin/sh\nsleep 30 &\necho $! > '${pidFile}'\nwait\n`,
      0o700,
    );

    const res = await streamAnsible(
      "ansible-playbook",
      ["playbooks/site.yml"],
      { project: "infra", path: projectPath },
      { masker: new Masker(), timeoutMs: 250, cancelGraceMs: 150 },
      { which: () => script },
    );

    expect(res.outcome).toBe("timed_out");
    expect(res.code).toBe(124);
    if (existsSync(pidFile)) {
      const childPid = Number(readFileSync(pidFile, "utf8").trim());
      if (childPid > 0) {
        let alive = true;
        try { process.kill(childPid, 0); } catch { alive = false; }
        expect(alive).toBe(false);
      }
    }
  });
});

describe("streaming events per host and non-event output", () => {
  // SPECSFY: AC-006
  test("AC-006 streams play, task, host results (ok, skipped, changed, loop, no_log, failed) and recap before finish", async () => {
    const projectPath = await lab.registered();
    const lines = fixture("playbook-run.jsonl").trim().split("\n");
    const seenBeforeFinish: AnsibleEvent[] = [];
    let finished = false;

    const res = await streamAnsible(
      "ansible-playbook",
      ["playbooks/site.yml", "--diff"],
      { project: "infra", path: projectPath, environment: "producao" },
      {
        masker: new Masker(),
        onEvent: (event) => {
          expect(finished).toBe(false);
          seenBeforeFinish.push(event);
        },
      },
      lab.deps({
        exec: async (call) => {
          for (const line of lines) {
            call.onStdoutLine?.(line);
            await Bun.sleep(1);
          }
          call.onStdoutLine?.("[WARNING]: some non-json warning line");
          call.onStdoutLine?.('{"unrelated": true}');
          finished = true;
          return { code: 2, stdout: [...lines, "[WARNING]: some non-json warning line", '{"unrelated": true}'].join("\n"), stderr: "" };
        },
      }),
    );

    expect(res.outcome).toBe("completed");
    expect(res.code).toBe(2);
    expect(seenBeforeFinish).toHaveLength(lines.length);
    expect(res.events).toHaveLength(lines.length);

    const hostResults = res.events.filter((e) => e.type === "host_result");
    expect(hostResults.map((e) => e.status)).toEqual(["ok", "skipped", "changed", "changed", "ok", "failed"]);

    const loopResult = hostResults.find((e) => e.task === "Create directories in a loop");
    expect(loopResult?.items).toBe(2);
    expect(loopResult?.diff).toHaveLength(2);

    const noLogResult = hostResults.find((e) => e.task === "Handle sensitive step");
    expect(noLogResult?.noLog).toBe(true);
    expect(noLogResult?.stdout).toBeNull();
    expect(noLogResult?.diff).toBeNull();

    const recap = res.events.at(-1);
    expect(recap?.type).toBe("recap");
    if (recap?.type === "recap") {
      expect(recap.hosts["web-01"]).toMatchObject({ ok: 4, changed: 2, failed: 1, skipped: 1, unreachable: 0 });
    }

    // Non-callback lines must not become events; they stay available masked in nonEventOutput.
    expect(parseCallbackLine('{"unrelated": true}')).toBeNull();
    expect(res.nonEventOutput).toContain("[WARNING]: some non-json warning line");
    expect(res.nonEventOutput).toContain('{"unrelated": true}');
  });

  // SPECSFY: AC-006
  test("AC-006 preserves existing runAnsible behavior unchanged", async () => {
    const projectPath = await lab.registered();
    const res = await runAnsible(
      "ansible",
      ["--version"],
      { project: "infra", path: projectPath },
      { masker: new Masker() },
      lab.deps({ exec: async () => ({ code: 0, stdout: "ansible [core 2.19.4]\n", stderr: "" }) }),
    );
    expect(res.code).toBe(0);
    expect(res.stdout).toBe("ansible [core 2.19.4]\n");
  });
});

describe("cancellation with real child process group", () => {
  // SPECSFY: AC-007
  test("AC-007 sends SIGINT to process group, waits grace period, then SIGTERM when SIGINT is ignored, leaving no child alive", async () => {
    const projectPath = await lab.registered();
    const childPidFile = lab.path("ignored-int-child.pid");
    const readyFile = lab.path("ignored-int-ready");
    const intSeenFile = lab.path("ignored-int-seen");
    // Shell script that traps SIGINT (ignores it), spawns a background child, emits one JSONL event, and waits.
    const script = lab.write(
      "ignore-sigint.sh",
      [
        "#!/bin/sh",
        `trap 'echo got-int > "${intSeenFile}"' INT`,
        `sleep 30 &`,
        `echo $! > "${childPidFile}"`,
        `echo '{"setupvibe":"ansible","type":"play_start","play":"Long play","hosts":["all"],"checkMode":false}'`,
        `touch "${readyFile}"`,
        "while true; do sleep 1; done",
      ].join("\n") + "\n",
      0o700,
    );

    const controller = new AbortController();
    const events: AnsibleEvent[] = [];

    const promise = streamAnsible(
      "ansible-playbook",
      ["playbooks/site.yml"],
      { project: "infra", path: projectPath },
      {
        masker: new Masker(),
        signal: controller.signal,
        cancelGraceMs: 300,
        onEvent: (event) => {
          events.push(event);
          if (event.type === "play_start") controller.abort();
        },
      },
      { which: () => script },
    );

    const res = await promise;
    expect(res.outcome).toBe("cancelled");
    expect(res.code).toBe(130);
    expect(events).toHaveLength(1);
    expect(existsSync(intSeenFile)).toBe(true);

    // Give the OS a brief moment to reap the process group, then verify the child is dead.
    await Bun.sleep(50);
    expect(existsSync(childPidFile)).toBe(true);
    const childPid = Number(readFileSync(childPidFile, "utf8").trim());
    expect(childPid).toBeGreaterThan(0);
    let alive = true;
    try { process.kill(childPid, 0); } catch { alive = false; }
    expect(alive).toBe(false);
  });
});

describe("cancellation from outside and of a stubborn program", () => {
  /** A program that starts a child and ignores `signals`, and the pids of both once they are up. */
  const start = async (signals: string) => {
    const path = await lab.registered();
    const pids = lab.path("stubborn.pids");
    const script = lab.write("stubborn.sh", `#!/bin/sh\ntrap '' ${signals}\n(trap '' ${signals}; exec sleep 30) &\necho "$$ $!" > '${pids}'\nwhile :; do sleep 0.1; done\n`, 0o700);
    const up = async () => {
      for (let i = 0; i < 200 && !(existsSync(pids) && readFileSync(pids, "utf8").endsWith("\n")); i++) await Bun.sleep(20);
      return readFileSync(pids, "utf8").trim().split(" ").map(Number);
    };
    return { target: { project: "infra", path }, deps: { which: () => script }, up };
  };
  const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const gone = async (pids: number[]) => {
    for (let i = 0; i < 100 && pids.some(alive); i++) await Bun.sleep(20);
    return pids.filter(alive);
  };

  // SPECSFY: AC-007
  test("AC-007 a signal sent to SetupVibe itself cancels the run and leaves no process behind", async () => {
    const { target, deps, up } = await start("INT");
    const run = streamAnsible("ansible-playbook", ["site.yml"], target, { masker: new Masker(), cancelGraceMs: 100 }, deps);
    const pids = await up();
    process.emit("SIGINT", "SIGINT");
    expect((await run).outcome).toBe("cancelled");
    expect(await gone(pids)).toEqual([]);
    expect(process.listenerCount("SIGHUP")).toBe(0);
  });

  // SPECSFY: AC-007
  test("AC-007 a program that ignores SIGINT and SIGTERM is killed", async () => {
    const { target, deps, up } = await start("INT TERM");
    const controller = new AbortController();
    const run = streamAnsible("ansible-playbook", ["site.yml"], target, { masker: new Masker(), cancelGraceMs: 100, signal: controller.signal }, deps);
    const pids = await up();
    controller.abort();
    expect((await run).outcome).toBe("cancelled");
    expect(await gone(pids)).toEqual([]);
  });
});

describe("secret masking in streamAnsible", () => {
  // SPECSFY: AC-010
  test("AC-010 hides by the name of the variable in the output of a task, not only in a diff", async () => {
    const path = await lab.registered();
    const line = JSON.stringify({ setupvibe: "ansible", type: "host_result", host: "web1", task: "env", action: "command", status: "ok", stdout: "HOME=/root\nDB_PASSWORD=never-seen-before\napi_token: other-unknown", message: null, stderr: null });
    const events: AnsibleEvent[] = [];
    await streamAnsible("ansible", ["all"], { project: "infra", path }, { masker: new Masker(), onEvent: (e) => { events.push(e); } }, lab.deps({ exec: async () => ({ code: 0, stdout: line, stderr: "" }) }));
    const text = JSON.stringify(events);
    expect(text).toContain("HOME=/root");
    expect(text).not.toContain("never-seen-before");
    expect(text).not.toContain("other-unknown");
  });

  // SPECSFY: AC-010
  test("AC-010 masks vault secrets, env SECRET_VARIABLES, secret names and formatOf patterns in diff before onEvent", async () => {
    const projectPath = await lab.registered();
    const ghToken = "ghp_1234567890abcdef1234567890abcdef1234";
    const masterKey = "master-key-secret-9999";
    const privKey = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmU=\n-----END OPENSSH PRIVATE KEY-----";
    const remoteToken = "ghp_abcdef1234567890abcdef1234567890abcd";
    const urlPass = "postgres://app:super-db-pass-77@db.internal/prod";

    const masker = new Masker();
    masker.addValue(SECRET);
    masker.addValue(INLINE);
    masker.addName("custom_api_secret");

    const diffLine = JSON.stringify({
      setupvibe: "ansible",
      type: "host_result",
      host: "web-01",
      task: "Render config",
      action: "ansible.builtin.template",
      status: "changed",
      changed: true,
      ignored: false,
      message: `using ${SECRET} and ${KEY} and ${masterKey} and ${ghToken}`,
      stdout: `base64=${Buffer.from(SECRET).toString("base64")} url=${encodeURIComponent(INLINE)}`,
      stderr: `token=${remoteToken}`,
      rc: 0,
      diff: [
        {
          after_header: "/etc/app.env",
          after: [
            `db_password: ${SECRET}`,
            `api_token=plain-open-token`,
            `database_url=${urlPass}`,
            `github=${remoteToken}`,
            privKey,
          ].join("\n"),
        },
      ],
      durationMs: 50,
      items: null,
      noLog: false,
    });

    const received: AnsibleEvent[] = [];
    let seenCall: AnsibleCall | undefined;

    const res = await streamAnsible(
      "ansible-playbook",
      ["playbooks/site.yml", "--diff"],
      { project: "infra", path: projectPath, environment: "producao" },
      {
        masker,
        onEvent: (event) => {
          // Verify masking already happened BEFORE onEvent was called.
          const serialized = JSON.stringify(event);
          for (const leaked of [SECRET, INLINE, KEY, masterKey, ghToken, remoteToken, "super-db-pass-77", "plain-open-token", "b3BlbnNzaC1rZXktdjEAAAAABG5vbmU="]) {
            expect(serialized).not.toContain(leaked);
          }
          received.push(event);
        },
      },
      lab.deps({
        env: { PATH: "/usr/bin", SETUPVIBE_MASTER_KEY: masterKey, GH_TOKEN: ghToken },
        exec: async (call) => {
          seenCall = call;
          call.onStdoutLine?.(diffLine);
          call.onStdoutLine?.(`non-json leak ${SECRET} ${ghToken}`);
          return { code: 0, stdout: `${diffLine}\nnon-json leak ${SECRET} ${ghToken}`, stderr: `err ${KEY} ${masterKey}` };
        },
      }),
    );

    expect(received).toHaveLength(1);
    const allOut = JSON.stringify({ events: res.events, stderr: res.stderr, nonEventOutput: res.nonEventOutput });
    for (const leaked of [SECRET, INLINE, KEY, masterKey, ghToken, remoteToken, "super-db-pass-77", "plain-open-token", "b3BlbnNzaC1rZXktdjEAAAAABG5vbmU="]) {
      expect(allOut).not.toContain(leaked);
    }
    expect(allOut).toContain("(secret)");
    // Key and project secrets never appear in argv or env.
    expect(seenCall!.argv.join(" ")).not.toContain(KEY);
    expect(seenCall!.argv.join(" ")).not.toContain(SECRET);
    expect(JSON.stringify(seenCall!.env)).not.toContain(KEY);
    expect(JSON.stringify(seenCall!.env)).not.toContain(SECRET);
  });
});
