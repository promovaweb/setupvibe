/** Call of the PIN change (spec 0039): `POST /api/v1/settings/pin`. */
import { api } from "../../lib/api.ts";

export interface PinChange {
  currentPin: string;
  newPin: string;
}

/** Changes the PIN with the current one; answers how many other sessions ended. */
export const changePin = (body: PinChange) => api.changePin(body);
