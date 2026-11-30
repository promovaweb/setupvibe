/** Nos subprocessos de prévia, reserva um cenário com espaço suficiente para chegar ao planejamento. */
import { spyOn } from "bun:test";
import * as requirements from "../../init/requirements";

spyOn(requirements, "freeDiskGb").mockReturnValue(100);
