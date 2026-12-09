/**
 * Drawer of an item of the Inventory (spec 0052): clicking the name of a
 * tool, in any tab of the list or in the detail of a bundle, opens its sheet
 * over the page, without leaving it. The item lives in the address
 * (`?item=<id>`, added to the current one), so a reload or a shared link
 * opens it again and the back button closes it.
 *
 * The sheet comes from GET /api/v1/inventory/:id, the same data `show <id>`
 * prints and the item screen of the TUI draws: the long description, the
 * versions, when SetupVibe installed it, how, where its program is, the site
 * and the documentation (new tab, `rel="noopener noreferrer"`), what it
 * requires, what requires it, the bundles that hold it and the terminal
 * command with a copy button. The actions the status allows go through the
 * operation dialog of the page; the plan of the main action shows on request.
 *
 * It is the native dialog of `Dialog` docked to the right (`variant="side"`):
 * the browser traps the focus, `Esc` closes it and the page behind is inert.
 * On a phone it takes the whole screen with the close button in its header.
 * When it closes, the focus goes back to the name that opened it.
 */
import { useEffect, useState } from "react";
import { Download, ExternalLink, ListChecks, PackageSearch, RefreshCw, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem, ItemInfo } from "../../lib/types.ts";
import { categoryIcon } from "./categoryIcon.tsx";
import { kitHref } from "./bundles.ts";
import { ItemPlan } from "./ItemPlan.tsx";
import { MethodNote } from "./MethodNote.tsx";
import { toneOf, VERBS, type Verb } from "./model.ts";

const VERB_ICON = { install: Download, update: RefreshCw, remove: Trash2 } as const;

interface ItemDrawerProps {
  id: string;
  /** Name known from the list, shown while the sheet loads. */
  name?: string;
  onClose(): void;
  /** Opens the sheet of another item (a dependency) in the same drawer. */
  onOpen(id: string): void;
  onAction(verb: Verb, ids: string[]): void;
}

type Sheet = { state: "loading" } | { state: "ready"; item: ItemInfo } | { state: "missing" } | { state: "failed" };

/** A version: a Git commit pinned as a version shows its first seven characters, with the whole hash in the title. */
function version(value: string | null | undefined) {
  if (!value) return undefined;
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

/** Heading of a block of the sheet. */
function Heading({ children }: { children: string }) {
  return <h3 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">{children}</h3>;
}

export function ItemDrawer({ id, name, onClose, onOpen, onAction }: ItemDrawerProps) {
  const { t, language } = useI18n();
  const [sheet, setSheet] = useState<Sheet>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [plan, setPlan] = useState(false);
  // The element that had the focus when the drawer opened: read during the first render, before the dialog takes the focus.
  const [opener] = useState(() => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null)));

  useEffect(() => {
    let stale = false;
    setSheet({ state: "loading" });
    setPlan(false);
    api.item(id).then(
      (data) => !stale && setSheet({ state: "ready", item: data.item }),
      (error) => !stale && setSheet({ state: error instanceof ApiError && error.status === 404 ? "missing" : "failed" }),
    );
    return () => {
      stale = true;
    };
  }, [id, turn]);

  // Back to the name that opened it, unless another dialog (the operation) took the focus meanwhile.
  useEffect(
    () => () => {
      // Two frames: the page settles first (the view swap of the router may still be running).
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (document.querySelector("dialog[open]")) return;
          const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
          for (const target of [opener, row]) {
            if (!target || target === document.body || !target.isConnected) continue;
            target.focus();
            if (document.activeElement === target) return;
          }
        }),
      );
    },
    [],
  );

  const item = sheet.state === "ready" ? sheet.item : undefined;
  const title = item?.name ?? name ?? id;
  const Icon = categoryIcon(item?.category);
  const date = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" }).format(new Date(at));
  const verbs = item ? VERBS.filter((verb) => item.actions.includes(verb)) : [];
  const asItem = (info: ItemInfo): InventoryItem => ({ id: info.id, name: info.name, description: info.description, version: info.version, status: info.status, method: info.method });
  const relation = (entries: ItemInfo["requires"]) =>
    entries.length ? (
      <span className="flex flex-wrap gap-1.5">
        {entries.map((entry) => (
          <Button key={entry.id} variant="outline" className="h-7 gap-1.5 px-2 font-mono text-xs" aria-label={t("drawer.open", { name: entry.id })} onClick={() => onOpen(entry.id)}>
            {entry.id}
            <span className="font-sans text-muted">{t(`status.${entry.status}`)}</span>
          </Button>
        ))}
      </span>
    ) : undefined;

  return (
    <Dialog
      title={title}
      variant="side"
      marker="data-item-drawer"
      closeLabel={t("detail.close")}
      onClose={onClose}
      footer={
        item ? (
          <div data-item-actions="" className="flex flex-wrap justify-end gap-2">
            {verbs.length ? (
              verbs.map((verb) => {
                const VerbIcon = VERB_ICON[verb];
                return (
                  <Button key={verb} variant={verb === "remove" ? "danger" : "primary"} onClick={() => onAction(verb, [item.id])}>
                    <VerbIcon size={16} aria-hidden="true" />
                    {t(`btn.${verb}`)}
                  </Button>
                );
              })
            ) : (
              <span className="text-sm text-ink-2">{t("drawer.noAction")}</span>
            )}
          </div>
        ) : undefined
      }
    >
      {sheet.state === "loading" ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait flex flex-col gap-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-20" />
          <Skeleton className="h-32" />
        </div>
      ) : sheet.state === "missing" ? (
        <div data-item-missing="">
          <EmptyNote framed={false} icon={PackageSearch} title={t("drawer.missing")} body={t("drawer.missingWhy", { id })} />
        </div>
      ) : sheet.state === "failed" ? (
        <EmptyNote framed={false} icon={PackageSearch} title={t("drawer.error")} action={<Button onClick={() => setTurn(turn + 1)}>{t("app.retry")}</Button>} />
      ) : item ? (
        <div className="motion-safe:enter-rise flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span data-item-icon="" className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm text-ink-2">{item.categoryName[language]}</span>
              <code className="font-mono text-sm text-muted">{item.id}</code>
            </span>
            <span data-status-badge="" className="ml-auto">
              <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge>
            </span>
          </div>
          <p data-item-details="" className="m-0 leading-relaxed text-ink">
            <InlineCode text={item.details[language]} />
          </p>

          <section className="flex flex-col gap-2">
            <Heading>{t("drawer.machine")}</Heading>
            <Facts
              stack
              rows={[
                [t("inv.pinned"), <span className="num">{version(item.version)} <span className="text-muted">({item.versionPolicy})</span></span>],
                [t("inv.installedVersion"), version(item.installed)],
                [t("inv.installedOn"), item.installedAt ? <span className="num">{date(item.installedAt)}{item.installedAtSource === "log" ? <span className="text-muted"> · {t("drawer.fromLog")}</span> : null}</span> : <span className="text-muted">{t("inv.notRecorded")}</span>],
                [t("inv.method"), <MethodNote method={item.method} />],
                [t("inv.binary"), item.binary ? <span className="font-mono text-sm break-all">{item.binary}</span> : <span className="text-muted">{t("inv.noBinary")}</span>],
                ...(item.elsewhere ? ([[t("inv.elsewhere"), <span className="font-mono text-sm break-all">{item.elsewhere}</span>]] as const) : []),
              ]}
            />
          </section>

          <section className="flex flex-col gap-2">
            <Heading>{t("drawer.links")}</Heading>
            <div className="flex flex-col gap-1.5 text-sm">
              <a href={item.homepage} target="_blank" rel="noopener noreferrer" aria-label={t("drawer.siteLink")} className="inline-flex items-center gap-1.5 self-start break-all text-accent">
                <ExternalLink size={14} aria-hidden="true" className="shrink-0" />
                {item.homepage}
              </a>
              {item.docs ? (
                <a href={item.docs} target="_blank" rel="noopener noreferrer" aria-label={t("drawer.docsLink")} className="inline-flex items-center gap-1.5 self-start break-all text-accent">
                  <ExternalLink size={14} aria-hidden="true" className="shrink-0" />
                  {item.docs}
                </a>
              ) : null}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <Heading>{t("drawer.relations")}</Heading>
            <Facts
              stack
              rows={[
                [t("inv.requires"), relation(item.requires) ?? <span className="text-muted">{t("inv.none")}</span>],
                [t("inv.requiredBy"), relation(item.requiredBy) ?? <span className="text-muted">{t("inv.none")}</span>],
                [
                  t("inv.bundles"),
                  item.bundles.length ? (
                    <span className="flex flex-wrap gap-x-3 gap-y-1">
                      {item.bundles.map((bundle) => (
                        <Link key={bundle.id} href={kitHref(bundle.id)} className="text-accent">
                          {bundle.name[language]}
                        </Link>
                      ))}
                    </span>
                  ) : (
                    <span className="text-muted">{t("inv.none")}</span>
                  ),
                ],
              ]}
            />
          </section>

          <section className="flex flex-col gap-2">
            <Heading>{t("drawer.terminal")}</Heading>
            <CopyCommand command={item.command} label={t("inv.command")} />
            {verbs[0] ? (
              <Button variant="ghost" className="self-start" aria-expanded={plan} onClick={() => setPlan(!plan)}>
                <ListChecks size={16} aria-hidden="true" />
                {t(plan ? "drawer.hidePlan" : "drawer.plan")}
              </Button>
            ) : null}
            {plan && verbs[0] ? <ItemPlan key={`${item.id}-${verbs[0]}`} item={asItem(item)} verb={verbs[0]} /> : null}
          </section>
        </div>
      ) : null}
    </Dialog>
  );
}
