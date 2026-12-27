/**
 * Error envelope of the HTTP API (spec 0031, FR-001).
 *
 * Every refusal answers `{ ok: false, error: { code, message, details? } }`
 * with `code` in text and the HTTP status of the table below, the same
 * envelope the router of spec 0029 emits. An `AppError` becomes the name of
 * its exit code in lower case (`usage`, `not_found`, `locked`...) with
 * `details.exit_code`. Details only carry what is safe to show: field names,
 * accepted values, ids; never a credential or an argument value.
 */
import { AppError } from "../../core/app/errors.ts";
import { ExitCode, exitCodeName } from "../../core/app/exit-codes.ts";
import { HttpError } from "../router.ts";

/** HTTP status of each error code of this spec (section 10). */
export const API_ERROR_STATUS: Readonly<Record<string, number>> = Object.freeze({
  usage: 400,
  not_found: 404,
  locked: 409,
  not_running: 409,
  plan_required: 400,
  plan_mismatch: 409,
  plan_expired: 409,
  not_in_catalog: 400,
  command_not_allowed: 403,
  session_required: 403,
  sudo_denied: 403,
  too_many_attempts: 429,
  unknown_option: 400,
  invalid_argument: 400,
  body_too_large: 413,
  length_required: 411,
  too_large: 413,
  docker_disabled: 403,
  docker_unavailable: 503,
  no_reading: 503,
  too_many_clients: 503,
  permission: 403,
  network_or_api: 503,
  config: 500,
  generic_error: 500,
});

/** Status of the AppError codes that have one besides 500. */
const EXIT_STATUS: Partial<Record<number, number>> = {
  [ExitCode.USAGE]: 400,
  [ExitCode.NOT_FOUND]: 404,
  [ExitCode.PERMISSION]: 403,
  [ExitCode.LOCKED]: 409,
  [ExitCode.NETWORK_OR_API]: 503,
};

/** A refusal of the API, thrown by handlers and turned into the envelope. */
export class ApiError extends Error {
  readonly status: number;
  constructor(readonly code: string, message: string, readonly details?: Record<string, unknown>, readonly headers: Record<string, string> = {}, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status ?? API_ERROR_STATUS[code] ?? 500;
  }
}

/** Shortcut for `new ApiError(code, message, details, headers)`. */
export function apiError(code: string, message: string, details?: Record<string, unknown>, headers: Record<string, string> = {}): ApiError {
  return new ApiError(code, message, details, headers);
}

/** An AppError as an API error: code = exit code name in lower case, with details.exit_code. */
export function fromAppError(error: AppError): ApiError {
  const name = exitCodeName(error.code).toLowerCase();
  return new ApiError(name, error.message, { ...(error.details ?? {}), exit_code: error.code }, {}, EXIT_STATUS[error.code] ?? API_ERROR_STATUS[name] ?? 500);
}

/** JSON error envelope with optional details. */
export function errorResponse(status: number, code: string, message: string, details?: Record<string, unknown>, headers: Record<string, string> = {}): Response {
  const error = { code, message, ...(details ? { details } : {}) };
  return new Response(JSON.stringify({ ok: false, error }), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

/** Any thrown value as an error response; unknown errors become a generic 500 without their message. */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) return errorResponse(error.status, error.code, error.message, error.details, error.headers);
  if (error instanceof AppError) {
    const api = fromAppError(error);
    return errorResponse(api.status, api.code, api.message, api.details);
  }
  if (error instanceof HttpError) return errorResponse(error.status, error.code, error.message, undefined, error.headers);
  return errorResponse(500, "generic_error", "Internal error.");
}
