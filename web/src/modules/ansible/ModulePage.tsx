/**
 * One module as a full page (`/ansible/:project/:environment/modules/:module`,
 * spec 0113): what it does, its options, what it returns and the examples, as
 * its documentation tells. One of a collection that is not installed leads to
 * Galaxy.
 */
import { useMemo } from "react";
import { ArrowLeft, Blocks, BookOpen, CornerDownLeft, FileCode2, ListChecks } from "lucide-react";
import { Link, useRoute } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleModuleData, AnsibleModuleOption, AnsibleModuleReturn } from "../../lib/types.ts";
import { decodeSegment, listState } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls, type Target } from "./ansible.ts";
import { CodeBlock, CodeName, DocLine, DocText } from "./docs.tsx";
import { Notes } from "./Notes.tsx";
import { ReadFailure, Section, usePhone, useRead } from "./parts.tsx";
import { Missing } from "./place.tsx";
import { MODULE_ROUTE, tabHref } from "./routes.ts";

export function ModulePage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const [, params] = useRoute<{ project: string; environment: string; module: string }>(MODULE_ROUTE);
  const target: Target = { project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) };
  const { project } = target;
  const name = decodeSegment(params?.module);
  const module = useRead(() => calls.read(project, "module", { module: name }), [project, name]);
  const list = tabHref(target, "modules");
  const details = module.refusal?.code === "not_found" ? module.refusal.details : undefined;
  return (
    <>
      <PageHeader
        title={name}
        icon={Blocks}
        meta={
          <div className="flex flex-col gap-1.5 text-sm text-ink-2">
            {module.data ? <p lang="en" className="measure">{module.data.summary}</p> : null}
            <Meta items={[project, module.data && <span className="font-mono text-code">{module.data.collection}</span>]} />
          </div>
        }
        actions={
          <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <Link href={list} state={listState()}>
              <ArrowLeft size={16} aria-hidden="true" />
              <ActionText>{t("ans.dt.back")}</ActionText>
            </Link>
          </Button>
        }
      />
      {module.data ? (
        <ModuleBody data={module.data} />
      ) : details?.reason === "collection" ? (
        <EmptyNote
          icon={Blocks}
          title={t("ans.md.noCollection", { name: String(details.collection) })}
          body={t(details.requested === true ? "ans.md.noCollectionAsked" : "ans.md.noCollectionBody")}
          className="max-w-none"
          action={
            <Button asChild variant="primary" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={tabHref(target, "galaxy")}>{t("ans.tl.openGalaxy")}</Link>
            </Button>
          }
        />
      ) : details?.reason === "module" ? (
        <Missing title={t("ans.md.notFound")} body={t("ans.md.notFoundBody", { name })} href={list} state={listState()} action={t("ans.md.back")} />
      ) : module.failed ? (
        <ReadFailure refusal={module.refusal} message={t("ans.md.oneError")} onRetry={module.reload} />
      ) : (
        <DetailSkeleton />
      )}
    </>
  );
}

type Row = AnsibleModuleOption & { path: string };
/** Every option in one list; the ones inside another come after it, with its name before theirs. */
export const optionRows = (options: readonly AnsibleModuleOption[], inside = ""): Row[] => options.flatMap((option) => [{ ...option, path: `${inside}${option.name}` }, ...optionRows(option.suboptions, `${inside}${option.name}.`)]);
const returnRows = (values: readonly AnsibleModuleReturn[], inside = ""): Array<AnsibleModuleReturn & { path: string }> => values.flatMap((value) => [{ ...value, path: `${inside}${value.name}` }, ...returnRows(value.contains, `${inside}${value.name}.`)]);

function ModuleBody({ data }: { data: AnsibleModuleData }) {
  const { t } = useI18n();
  const cards = usePhone("(max-width: 48rem)");
  const rows = useMemo(() => optionRows(data.options), [data]);
  const returns = useMemo(() => returnRows(data.returns), [data]);
  const typeOf = ({ type, elements }: { type: string | null; elements: string | null }) => (type && elements ? t("ans.md.typeOf", { type, elements }) : (type ?? "—"));
  const label = t("ans.md.optionsOf", { name: data.name });
  const names = (option: Row) => (
    <span className="flex min-w-32 flex-col items-start gap-1">
      <span className="font-mono text-code font-medium break-words"><CodeName name={option.path} /></span>
      {option.required ? <StatusBadge tone="warn">{t("ans.md.required")}</StatusBadge> : null}
      {option.aliases.length ? <span className="text-xs text-ink-2">{t("ans.md.aliases", { names: option.aliases.join(", ") })}</span> : null}
    </span>
  );
  const about = (option: Row) => (
    <div className="flex min-w-0 flex-col gap-2">
      <DocText text={option.description} />
      {option.choices.length ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{t("ans.md.choices")}</span>
          <ul className="flex flex-col gap-0.5">
            {option.choices.map((choice) => (
              <li key={choice.value} lang="en" className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <code className="font-mono text-code">{choice.value}</code>
                {choice.description.length ? <span className="text-ink-2"><DocLine parts={choice.description} /></span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
  const columns: GridColumn<Row>[] = [
    { id: "name", header: "ID", accessorKey: "path", cell: (cell) => names(cell.row.original) },
    { id: "type", header: t("ans.md.type"), accessorFn: typeOf, nowrap: true, cell: (cell) => <span className="font-mono text-code">{typeOf(cell.row.original)}</span> },
    { id: "default", header: t("ans.md.default"), accessorFn: (option) => option.default ?? "", cell: (cell) => <span className="font-mono text-code wrap-anywhere">{cell.row.original.default ?? "—"}</span> },
    { id: "description", header: t("ans.md.description"), accessorKey: "name", enableSorting: false, grow: true, cell: (cell) => about(cell.row.original) },
  ];
  return (
    <>
      {data.deprecated ? <Notes label={t("ans.md.deprecated")} title={t("ans.md.deprecated")} items={data.deprecated.map((parts, index) => <DocLine key={index} parts={parts} />)} /> : null}
      <Panel aria-labelledby="sv-ans-mod-about" style={enter(1)} className="enter-rise h-auto">
        <PanelHeader id="sv-ans-mod-about" title={t("ans.md.about")} icon={BookOpen} />
        <div className="flex flex-col gap-4 p-4">
          <DocText text={data.description} />
          {data.requirements.length ? (
            <Section title={t("ans.md.requirements")}>
              <DocText text={data.requirements} className="text-sm" />
            </Section>
          ) : null}
          {data.notes.length ? (
            <Section title={t("ans.md.notes")}>
              <DocText text={data.notes} className="text-sm text-ink-2" />
            </Section>
          ) : null}
        </div>
      </Panel>
      {data.examples ? (
        <Panel aria-labelledby="sv-ans-mod-examples" style={enter(2)} className="enter-rise h-auto min-w-0">
          <PanelHeader id="sv-ans-mod-examples" title={t("ans.md.examples")} icon={FileCode2} />
          <div className="p-4 pt-2">
            <CodeBlock code={data.examples} label={t("ans.md.examplesCode")} />
          </div>
        </Panel>
      ) : null}
      <Panel aria-labelledby="sv-ans-mod-options" style={enter(3)} className="enter-rise h-auto min-w-0">
        <PanelHeader id="sv-ans-mod-options" title={t("ans.md.options")} icon={ListChecks}>
          <span className="num text-sm text-ink-2">{rows.length}</span>
        </PanelHeader>
        <div className="pt-3">
          {!rows.length ? (
            <p className="px-4 pb-4 text-sm text-ink-2">{t("ans.md.noOptions")}</p>
          ) : cards ? (
            <ul aria-label={label} className="flex flex-col border-t border-rule">
              {rows.map((option) => (
                <li key={option.path} className="flex flex-col gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                  {names(option)}
                  <Meta className="text-sm text-ink-2" items={[<span className="font-mono text-code">{typeOf(option)}</span>, option.default !== null && <>{t("ans.md.default")}: <span className="font-mono text-code">{option.default}</span></>]} />
                  {about(option)}
                </li>
              ))}
            </ul>
          ) : (
            <DataGrid<Row> flush className="[&_td]:align-top" label={label} columns={columns} rows={rows} rowId={(option) => option.path} />
          )}
        </div>
      </Panel>
      {returns.length ? (
        <Panel aria-labelledby="sv-ans-mod-returns" style={enter(4)} className="enter-rise h-auto min-w-0">
          <PanelHeader id="sv-ans-mod-returns" title={t("ans.md.returns")} icon={CornerDownLeft} />
          <ul className="mt-3 flex flex-col border-t border-rule">
            {returns.map((value) => (
              <li key={value.path} className="flex flex-col gap-1.5 border-b border-rule px-4 py-3 last:border-b-0">
                <Meta items={[<span className="font-mono text-code font-medium">{value.path}</span>, <span className="font-mono text-code text-ink-2">{typeOf(value)}</span>]} />
                <DocText text={value.description} />
                {value.returned.length ? <p className="text-sm text-ink-2">{t("ans.md.returned")} <span lang="en"><DocLine parts={value.returned} /></span></p> : null}
                {value.sample !== null ? <p className="text-sm text-ink-2">{t("ans.md.sample")} <code className="font-mono text-code wrap-anywhere">{value.sample}</code></p> : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}
