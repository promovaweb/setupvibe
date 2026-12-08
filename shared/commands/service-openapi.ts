/**
 * `service openapi` (spec 0050, FR-007): the OpenAPI 3.1 document of the
 * API of this edition, without the service running.
 *
 * It prints the same document that `GET /api/v1/openapi.json` serves and the
 * API screen of the web explores (`openApiDocument`), built from the routes
 * of the edition: QEMU appears only on Omarchy, Docker only where the edition
 * has it. Text mode prints the JSON document itself, ready for a file
 * (`service openapi > openapi.json`) or another tool; `--json` wraps it in
 * the usual envelope, under `data`. It reads no secret and opens no
 * database, so it needs no permission and always ends with 0.
 */
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId } from "../core/app/edition.ts";
import type { Command } from "../core/cli/registry.ts";
import { openApiDocument } from "../service/api/openapi.ts";

export const openapiCommand: Command = {
  name: "openapi",
  description: "Print the OpenAPI 3.1 document of the service API of this edition, without the service running.",
  longDescription:
    "The same document the service serves at /api/v1/openapi.json and the API screen of the web (/api-docs) explores: every route of the edition with its parameters, bodies, answers, errors and access rule. Text mode prints the JSON document; --json puts it under data.",
  examples: [`${manifest.bin} server service openapi > openapi.json`, `${manifest.bin} linux service openapi --json`],
  run: () => {
    const document = openApiDocument(currentEditionId());
    return { data: document, text: () => JSON.stringify(document, null, 2) };
  },
};
