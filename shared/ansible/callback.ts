/**
 * Embedded Ansible stdout callback plugin and event parser (spec 0110, DEC-001).
 *
 * Uses only `ansible-core` 2.16+ (`CallbackBase`),
 * requiring no external collection such as `ansible.posix`. The plugin is
 * written to `~/.setupvibe/ansible/callbacks/setupvibe_jsonl.py` (owner-only,
 * atomic swap, rewritten only when the content changes) and loaded by Ansible
 * itself via environment variables. SetupVibe never invokes Python directly.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { paths } from "../core/config/paths.ts";

/** Name passed to `ANSIBLE_STDOUT_CALLBACK`. */
export const CALLBACK_NAME = "setupvibe_jsonl";
/** File name of the plugin inside `~/.setupvibe/ansible/callbacks/`. */
export const CALLBACK_FILE = `${CALLBACK_NAME}.py`;
/** Marker field emitted by the callback so non-callback JSON is never mistaken for an event. */
const CALLBACK_MARKER = "ansible";

/** One file or state diff reported by Ansible (`--diff`). */
export interface AnsibleDiff {
  before_header?: string;
  after_header?: string;
  before?: string;
  after?: string;
  prepared?: string;
}

export type AnsibleHostStatus = "ok" | "changed" | "failed" | "unreachable" | "skipped";

export interface AnsiblePlayStartEvent {
  type: "play_start";
  play: string;
  hosts: string[];
  checkMode: boolean;
}

export interface AnsibleTaskStartEvent {
  type: "task_start";
  task: string;
  action: string;
  isConditional: boolean;
}

export interface AnsibleHostResultEvent {
  type: "host_result";
  host: string;
  task: string;
  action: string;
  status: AnsibleHostStatus;
  changed: boolean;
  ignored: boolean;
  message: string | null;
  stdout: string | null;
  stderr: string | null;
  rc: number | null;
  diff: AnsibleDiff[] | null;
  durationMs: number | null;
  items: number | null;
  noLog: boolean;
}

export interface AnsibleRecapHost {
  ok: number;
  changed: number;
  unreachable: number;
  failed: number;
  skipped: number;
  rescued: number;
  ignored: number;
}

export interface AnsibleRecapEvent {
  type: "recap";
  hosts: Record<string, AnsibleRecapHost>;
}

export type AnsibleEvent =
  | AnsiblePlayStartEvent
  | AnsibleTaskStartEvent
  | AnsibleHostResultEvent
  | AnsibleRecapEvent;

/** Where the callback plugin lives on disk. */
export interface CallbackLocation {
  dir: string;
  file: string;
  name: string;
}

/**
 * Python stdout callback plugin loaded by `ansible-playbook` and `ansible`.
 * Emits one JSON object per line for play start, task start, host result
 * (including loops as one event with `items` count, and respecting `no_log`),
 * and the final recap.
 */
export const CALLBACK_SOURCE = `from __future__ import annotations

import json
import sys
import time

from ansible.plugins.callback import CallbackBase

DOCUMENTATION = r"""
name: setupvibe_jsonl
type: stdout
short_description: One JSON event per line for SetupVibe
version_added: "2.16"
description:
  - Emits one JSON object per line for play start, task start, host result and recap.
"""


def _as_text(value):
    if value is None or value == "":
        return None
    if isinstance(value, str):
        return value
    return str(value)


def _normalize_diff(raw):
    if not raw:
        return []
    entries = raw if isinstance(raw, list) else [raw]
    out = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        item = {}
        for key in ("before_header", "after_header", "before", "after", "prepared"):
            val = entry.get(key)
            if val is not None and val != "":
                item[key] = _as_text(val)
        if item:
            out.append(item)
    return out


class CallbackModule(CallbackBase):
    CALLBACK_VERSION = 2.0
    CALLBACK_TYPE = "stdout"
    CALLBACK_NAME = "setupvibe_jsonl"

    def __init__(self):
        super().__init__()
        self._task_start = {}
        self._host_start = {}

    def _emit(self, payload):
        payload["setupvibe"] = "ansible"
        sys.stdout.write(json.dumps(payload, default=str, ensure_ascii=False, separators=(",", ":")) + "\\n")
        sys.stdout.flush()

    def v2_playbook_on_play_start(self, play):
        hosts = play.hosts
        if isinstance(hosts, str):
            hosts = [hosts]
        elif isinstance(hosts, list):
            hosts = [str(h) for h in hosts]
        else:
            hosts = []
        self._emit({
            "type": "play_start",
            "play": play.get_name().strip(),
            "hosts": hosts,
            "checkMode": bool(getattr(play, "check_mode", False)),
        })

    def v2_playbook_on_task_start(self, task, is_conditional):
        self._task_start[task._uuid] = time.monotonic()
        self._emit({
            "type": "task_start",
            "task": task.get_name().strip(),
            "action": task.action,
            "isConditional": bool(is_conditional),
        })

    def v2_playbook_on_handler_task_start(self, task):
        self.v2_playbook_on_task_start(task, False)

    def v2_runner_on_start(self, host, task):
        self._host_start[(host.get_name(), task._uuid)] = time.monotonic()

    def _duration_ms(self, result):
        now = time.monotonic()
        host = result._host.get_name()
        uuid = result._task._uuid
        start = self._host_start.pop((host, uuid), None)
        if start is None:
            start = self._task_start.get(uuid)
        if start is None:
            return None
        return max(0, int(round((now - start) * 1000)))

    def _emit_result(self, result, status, ignored=False):
        res = result._result if isinstance(result._result, dict) else {}
        results = res.get("results")
        is_loop = isinstance(results, list)
        items = len(results) if is_loop else None
        task_no_log = bool(res.get("_ansible_no_log"))
        if is_loop and results and all(isinstance(r, dict) and r.get("_ansible_no_log") for r in results):
            task_no_log = True

        changed = bool(res.get("changed", False))
        if status == "ok" and changed:
            status = "changed"

        if task_no_log:
            message = "Output hidden because no_log is set."
            stdout = None
            stderr = None
            rc = None
            diff = None
        else:
            message = _as_text(res.get("msg"))
            stdout = _as_text(res.get("stdout"))
            if stdout is None and isinstance(res.get("stdout_lines"), list):
                stdout = _as_text("\\n".join(str(line) for line in res.get("stdout_lines")))
            stderr = _as_text(res.get("stderr"))
            if stderr is None and res.get("module_stderr"):
                stderr = _as_text(res.get("module_stderr"))
            rc = res.get("rc") if isinstance(res.get("rc"), int) else None
            diffs = _normalize_diff(res.get("diff"))

            if is_loop:
                for entry in results:
                    if not isinstance(entry, dict) or entry.get("_ansible_no_log"):
                        continue
                    diffs.extend(_normalize_diff(entry.get("diff")))
                    if status == "failed" and entry.get("failed"):
                        if not message or message in ("All items completed", "One or more items failed"):
                            message = _as_text(entry.get("msg")) or message
                        if stdout is None and entry.get("stdout") is not None:
                            stdout = _as_text(entry.get("stdout"))
                        if stderr is None and entry.get("stderr") is not None:
                            stderr = _as_text(entry.get("stderr"))
                        if rc is None and isinstance(entry.get("rc"), int):
                            rc = entry.get("rc")

            diff = diffs if diffs else None

        self._emit({
            "type": "host_result",
            "host": result._host.get_name(),
            "task": result._task.get_name().strip(),
            "action": result._task.action,
            "status": status,
            "changed": changed,
            "ignored": bool(ignored),
            "message": message,
            "stdout": stdout,
            "stderr": stderr,
            "rc": rc,
            "diff": diff,
            "durationMs": self._duration_ms(result),
            "items": items,
            "noLog": task_no_log,
        })

    def v2_runner_on_ok(self, result):
        self._emit_result(result, "ok")

    def v2_runner_on_failed(self, result, ignore_errors=False):
        self._emit_result(result, "failed", ignored=ignore_errors)

    def v2_runner_on_unreachable(self, result):
        self._emit_result(result, "unreachable")

    def v2_runner_on_skipped(self, result):
        self._emit_result(result, "skipped")

    def v2_playbook_on_stats(self, stats):
        hosts = {}
        for host in sorted(stats.processed.keys()):
            s = stats.summarize(host)
            hosts[host] = {
                "ok": int(s.get("ok", 0)),
                "changed": int(s.get("changed", 0)),
                "unreachable": int(s.get("unreachable", 0)),
                "failed": int(s.get("failures", 0)),
                "skipped": int(s.get("skipped", 0)),
                "rescued": int(s.get("rescued", 0)),
                "ignored": int(s.get("ignored", 0)),
            }
        self._emit({
            "type": "recap",
            "hosts": hosts,
        })
`;

/** Directory where SetupVibe stores its Ansible callback plugin. */
export function callbackDir(): string {
  return join(paths.base(), "ansible", "callbacks");
}

/**
 * Ensures the callback plugin exists at `~/.setupvibe/ansible/callbacks/`
 * with mode 0700 on the folder and 0600 on the file, using an atomic swap and
 * only rewriting when the content differs.
 */
export function ensureCallback(): CallbackLocation {
  const dir = callbackDir();
  const file = join(dir, CALLBACK_FILE);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  if (!existsSync(file) || readFileSync(file, "utf8") !== CALLBACK_SOURCE) {
    const temporary = `${file}.tmp-${process.pid}`;
    writeFileSync(temporary, CALLBACK_SOURCE, { mode: 0o600 });
    renameSync(temporary, file);
    chmodSync(file, 0o600);
  }
  return { dir, file, name: CALLBACK_NAME };
}

const VALID_HOST_STATUSES = new Set<AnsibleHostStatus>(["ok", "changed", "failed", "unreachable", "skipped"]);

/** Parses one stdout line emitted by `setupvibe_jsonl`; returns null for any non-callback line. */
export function parseCallbackLine(line: string): AnsibleEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.setupvibe !== CALLBACK_MARKER) return null;

  switch (obj.type) {
    case "play_start":
      if (typeof obj.play !== "string") return null;
      return {
        type: "play_start",
        play: obj.play,
        hosts: Array.isArray(obj.hosts) ? obj.hosts.map(String) : [],
        checkMode: Boolean(obj.checkMode),
      };
    case "task_start":
      if (typeof obj.task !== "string") return null;
      return {
        type: "task_start",
        task: obj.task,
        action: typeof obj.action === "string" ? obj.action : "",
        isConditional: Boolean(obj.isConditional),
      };
    case "host_result": {
      if (typeof obj.host !== "string" || typeof obj.task !== "string") return null;
      const status = obj.status as AnsibleHostStatus;
      if (!VALID_HOST_STATUSES.has(status)) return null;
      return {
        type: "host_result",
        host: obj.host,
        task: obj.task,
        action: typeof obj.action === "string" ? obj.action : "",
        status,
        changed: Boolean(obj.changed),
        ignored: Boolean(obj.ignored),
        message: typeof obj.message === "string" ? obj.message : null,
        stdout: typeof obj.stdout === "string" ? obj.stdout : null,
        stderr: typeof obj.stderr === "string" ? obj.stderr : null,
        rc: typeof obj.rc === "number" ? obj.rc : null,
        diff: Array.isArray(obj.diff) ? (obj.diff as AnsibleDiff[]) : null,
        durationMs: typeof obj.durationMs === "number" ? obj.durationMs : null,
        items: typeof obj.items === "number" ? obj.items : null,
        noLog: Boolean(obj.noLog),
      };
    }
    case "recap":
      if (!obj.hosts || typeof obj.hosts !== "object" || Array.isArray(obj.hosts)) return null;
      return {
        type: "recap",
        hosts: obj.hosts as Record<string, AnsibleRecapHost>,
      };
    default:
      return null;
  }
}
