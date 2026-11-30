/** Solicita desligamento ACPI pelo monitor privado da VM, após confirmar o UUID do convidado. */
import { createConnection } from "node:net";
import { createInterface } from "node:readline";
import { error } from "../core/app/errors.ts";

export async function requestPowerdown(path: string, uuid: string) {
  const socket = createConnection(path);
  const lines = createInterface({ input: socket, crlfDelay: Infinity });
  const timer = setTimeout(() => socket.destroy(error.config("Tempo esgotado na comunicação com o monitor QEMU.")), 5000);
  const send = (execute: string) => socket.write(JSON.stringify({ execute, id: execute }) + "\n");
  try {
    for await (const line of lines) {
      const msg = JSON.parse(line);
      if (msg.error) throw error.config("O monitor QEMU recusou a operação.", { reason: msg.error.desc });
      if (msg.QMP) send("qmp_capabilities");
      if (msg.id === "qmp_capabilities") send("query-uuid");
      if (msg.id === "query-uuid") {
        if (msg.return?.UUID !== uuid) throw error.config("UUID divergente no monitor QEMU.");
        send("system_powerdown");
      }
      if (msg.id === "system_powerdown") return;
    }
    throw error.config("O monitor QEMU encerrou a conexão.");
  } finally { clearTimeout(timer); lines.close(); socket.destroy(); }
}
