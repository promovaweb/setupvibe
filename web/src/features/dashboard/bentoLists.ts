/**
 * The lists of the big cells of the bento (spec 0046, DEC-011, review of the
 * captures): a module with something to fix shows what it is, from the same
 * readings its own screen uses, with no new route of the API. The Doctor
 * lists its failures and then its warnings, Users the lines of the check
 * still pending, the Inventory the items with a problem and Docker the
 * containers that are not running. A module is read only while its card of
 * the overview says warn or error, so the Painel asks nothing it will not
 * show.
 *
 * Each list is `undefined` while it loads and `null` when the reading failed
 * or the module has no list: then the cell is not a big one.
 */
import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { CardState, ModuleCard } from "../../lib/types.ts";
import { passes } from "../../modules/inventory/model.ts";
import { useFindingText } from "../../modules/doctor/findingText.ts";

export interface BentoEntry {
  key: string;
  text: string;
  tone: CardState;
}

/** The modules that have a list for a big cell. */
export const LISTED = new Set(["doctor", "users", "inventory", "docker"]);
const urgent = (card: ModuleCard) => card.state === "warn" || card.state === "error";

type Raw = { doctor?: Awaited<ReturnType<typeof api.doctor>>; users?: Awaited<ReturnType<typeof api.users>>; inventory?: Awaited<ReturnType<typeof api.inventory>>; docker?: Awaited<ReturnType<typeof api.dockerContainers>> };
const LOADERS: { [K in keyof Raw]-?: () => Promise<NonNullable<Raw[K]>> } = { doctor: api.doctor, users: api.users, inventory: api.inventory, docker: api.dockerContainers };

export function useBentoLists(cards: readonly ModuleCard[] | undefined, disabled: ReadonlySet<string>): Record<string, BentoEntry[] | null | undefined> {
  const { t } = useI18n();
  const finding = useFindingText();
  const wanted = (cards ?? []).filter((card) => LISTED.has(card.module) && urgent(card) && !disabled.has(card.module)).map((card) => card.module as keyof Raw);
  const signature = wanted.join(",") + "|" + (cards ?? []).map((card) => `${card.module}:${card.state}:${card.summary.map((fact) => fact.value).join("/")}`).join(",");
  const [raw, setRaw] = useState<Record<string, unknown>>({});

  useEffect(() => {
    let stale = false;
    for (const module of wanted) {
      LOADERS[module]().then(
        (data) => !stale && setRaw((current) => ({ ...current, [module]: data })),
        () => !stale && setRaw((current) => ({ ...current, [module]: null })),
      );
    }
    return () => {
      stale = true;
    };
    // The readings follow the overview: a new state or a new count reads the module again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return useMemo(() => {
    const checklist = (label: string) => {
      const translated = t(`checklist.${label}`);
      return translated === `checklist.${label}` ? label : translated;
    };
    const lists: Record<string, BentoEntry[] | null | undefined> = {};
    for (const module of LISTED) {
      if (!wanted.includes(module as keyof Raw)) {
        lists[module] = null;
        continue;
      }
      const value = raw[module];
      if (value === undefined || value === null) {
        lists[module] = value as undefined | null;
        continue;
      }
      if (module === "doctor") {
        const findings = (value as NonNullable<Raw["doctor"]>).findings;
        lists[module] = [...findings.filter((entry) => entry.level === "fail"), ...findings.filter((entry) => entry.level === "warn")].map((entry) => ({ key: entry.id, text: finding(entry, "text"), tone: entry.level === "fail" ? "error" : "warn" }));
      } else if (module === "users") {
        lists[module] = (value as NonNullable<Raw["users"]>).checklist.filter((entry) => !entry.ok).map((entry) => ({ key: entry.label, text: checklist(entry.label), tone: "warn" }));
      } else if (module === "inventory") {
        lists[module] = (value as NonNullable<Raw["inventory"]>).categories.flatMap((category) => category.items).filter((item) => passes(item, "problems")).map((item) => ({ key: item.id, text: `${item.name} · ${t(`status.${item.status}`)}`, tone: item.status === "failed" ? "error" : "warn" }));
      } else {
        lists[module] = (value as NonNullable<Raw["docker"]>).filter((container) => container.state !== "running").map((container) => ({ key: container.id, text: `${container.name} · ${container.state}`, tone: "off" }));
      }
    }
    return lists;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, signature, t]);
}
