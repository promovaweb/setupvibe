/** Creates or changes one of the five things of the access of Proxmox (spec 0101, T030): each kind has its form. */
import { AccessGrantForm } from "./AccessGrantForm.tsx";
import { AccessGroupForm, AccessRoleForm, type GroupValues, type RoleValues } from "./AccessRoleForm.tsx";
import { AccessTokenForm } from "./AccessTokenForm.tsx";
import { AccessUserForm } from "./AccessUserForm.tsx";
import { CALLS, type AccessCalls } from "./AccessOperation.tsx";
import type { AccessItem, AccessKind, AccessPlaces, GrantValues, ReadAccess, TokenValues, UserValues } from "./access.ts";

interface AccessDialogProps {
  connection: string;
  places: AccessPlaces;
  kind: AccessKind;
  /** The line to change; without it, the form creates one. */
  item?: AccessItem;
  /** Token a new permission is for. */
  token?: string;
  /** Values the form opens with; never a password. */
  initial?: Partial<Omit<UserValues, "password"> & GroupValues & RoleValues & TokenValues & GrantValues>;
  read: ReadAccess;
  calls?: AccessCalls;
  onClose(changed: boolean, token?: string): void;
}

export function AccessDialog({ kind, item, token, initial, calls = CALLS, ...rest }: AccessDialogProps) {
  const shared = { ...rest, calls };
  if (kind === "user") return <AccessUserForm {...shared} initial={initial} row={item?.kind === "user" ? item.row : undefined} />;
  if (kind === "group") return <AccessGroupForm {...shared} initial={initial} row={item?.kind === "group" ? item.row : undefined} />;
  if (kind === "role") return <AccessRoleForm {...shared} initial={initial} row={item?.kind === "role" ? item.row : undefined} />;
  if (kind === "token") return <AccessTokenForm {...shared} initial={initial} row={item?.kind === "token" ? item.row : undefined} />;
  return <AccessGrantForm {...shared} initial={token ? { ...initial, type: "token", subject: token } : initial} row={item?.kind === "permission" ? item.row : undefined} />;
}
