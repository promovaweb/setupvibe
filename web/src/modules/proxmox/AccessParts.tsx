/** Pieces the details of the access of Proxmox share (spec 0101): a titled part and privileges by area. */
import { useId, type ReactNode } from "react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { Meta } from "./Meta.tsx";
import { byArea } from "./access.ts";

/** Privileges as one line for each area, without repeating it; `more` are lines that go after them. */
export function PrivilegeFacts({ privileges, more = [] }: { privileges: readonly string[]; more?: ReadonlyArray<readonly [label: string, value: ReactNode]> }) {
  const { t } = useI18n();
  if (!privileges.length) return <p className="text-sm text-ink-2">{t("pve.ac.noPrivileges")}</p>;
  return <Facts short rows={[...byArea(privileges).map(({ area, privileges: list }) => [area, <Meta items={list.map((privilege) => privilege.slice(area.length + 1))} />] as const), ...more]} />;
}

export function Part({ title, empty, children }: { title: string; empty?: string; children(labelledBy: string): ReactNode }) {
  const id = useId();
  return (
    <section className="flex flex-col gap-2 border-t border-rule pt-4">
      <h3 id={id} className="text-sm font-medium">{title}</h3>
      {empty ? <p className="text-sm text-ink-2">{empty}</p> : children(id)}
    </section>
  );
}
