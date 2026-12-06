/** In preview subprocesses, simulate enough free disk space to reach the planning stage. */
import { spyOn } from "bun:test";
import * as requirements from "../../init/requirements";

spyOn(requirements, "freeDiskGb").mockReturnValue(100);
