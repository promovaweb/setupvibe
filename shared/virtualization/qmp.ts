/** Requests an ACPI powerdown through the private VM monitor after confirming the guest UUID. */
import { createConnection } from "node:net";
import { createInterface } from "node:readline";
import { error } from "../core/app/errors.ts";

/** Speaks QMP over the Unix socket of one VM and sends `system_powerdown` only to the expected UUID. */
export async function requestPowerdown(path: string, uuid: string) {
  const socket = createConnection(path);
  const lines = createInterface({ input: socket, crlfDelay: Infinity });
  const timer = setTimeout(() => socket.destroy(error.config("The QEMU monitor did not answer in time.")), 5000);
  const send = (execute: string) => socket.write(JSON.stringify({ execute, id: execute }) + "\n");
  try {
    for await (const line of lines) {
      const msg = JSON.parse(line);
      if (msg.error) throw error.config("The QEMU monitor refused the operation.", { reason: msg.error.desc });
      if (msg.QMP) send("qmp_capabilities");
      if (msg.id === "qmp_capabilities") send("query-uuid");
      if (msg.id === "query-uuid") {
        if (msg.return?.UUID !== uuid) throw error.config("The QEMU monitor reports a different UUID.");
        send("system_powerdown");
      }
      if (msg.id === "system_powerdown") return;
    }
    throw error.config("The QEMU monitor closed the connection.");
  } finally { clearTimeout(timer); lines.close(); socket.destroy(); }
}
