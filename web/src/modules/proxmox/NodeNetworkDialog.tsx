/**
 * DNS and time zone of a node (spec 0106, T030). Each form opens with the
 * present values and only turns its button on when something changed; the plan
 * takes its place, and the form comes back with what was typed when the plan is
 * left. The time zone comes from a list with a search over it.
 */
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest, ProxmoxNodeReads } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { ClusterNotes } from "./ClusterOperation.tsx";
import { dnsChanged, dnsErrors, dnsRequest, planNotes, timezoneRequest, timezones, type DnsValues, type NodePlan } from "./node.ts";
import { NodeOperation } from "./NodeOperation.tsx";

const LABELS = { servers: "pve.nd.servers", search: "pve.nd.search", timezone: "pve.nd.timezone" } as const;
/** Each value that changes, with the present and the new one. */
export function NetworkBody({ plan }: { plan: NodePlan }) {
  const { t } = useI18n();
  return (
    <>
      <ClusterNotes notes={planNotes(plan.warning, t)} />
      <Section title={t("pve.sg.changes")}>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-rule text-ink-2">
              {["pve.sg.field", "pve.sg.current", "pve.sg.next"].map((key) => (
                <th key={key} scope="col" className="py-1.5 pr-2 font-medium first:w-1/4 last:pr-0">
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.changes?.map(({ field, current, next }) => (
              <tr key={field} className="border-b border-rule align-top last:border-b-0">
                <th scope="row" className="py-2 pr-2 font-normal text-ink-2">
                  {t(LABELS[field])}
                </th>
                <td className="py-2 pr-2">{current ?? t("pve.sg.none")}</td>
                <td className="py-2 font-medium">{next ?? t("pve.sg.none")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
}

function FormFrame({ title, ready, onSubmit, onCancel, children }: { title: string; ready: boolean; onSubmit(): void; onCancel(): void; children: ReactNode }) {
  const { t } = useI18n();
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) onSubmit();
  };
  return (
    <Dialog
      variant="wide"
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{t("op.cancel")}</Button>
          <Button type="submit" form={id} variant="primary" disabled={!ready}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.update")}
          </Button>
        </>
      }
    >
      <form id={id} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-3">
        {children}
      </form>
    </Dialog>
  );
}

const start = (dns: ProxmoxNodeReads["dns"]["dns"]): DnsValues => ({ servers: Array.from({ length: 3 }, (_, index) => dns.servers[index] ?? ""), search: dns.search ?? "" });
export function DnsForm({ node, dns, initial, onSubmit, onCancel }: { node: string; dns: ProxmoxNodeReads["dns"]["dns"]; initial?: DnsValues; onSubmit(values: DnsValues): void; onCancel(): void }) {
  const { t } = useI18n();
  const current = start(dns);
  const [values, setValues] = useState(initial ?? current);
  // What came with the form was typed before, so what is wrong in it is said at once.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set(initial ? ["0", "1", "2", "search"] : []));
  const errors = dnsErrors(current, values);
  const leave = (field: string) => setLeft((known) => new Set(known).add(field));
  const message = (field: string, key: string | undefined) => (key && left.has(field) ? t(key) : undefined);
  const ready = dnsChanged(current, values) && !errors.search && !errors.servers.some(Boolean);
  const text = { autoComplete: "off", autoCapitalize: "none", spellCheck: false } as const;
  return (
    <FormFrame title={t("pve.nd.dnsOf", { name: node })} ready={ready} onSubmit={() => onSubmit(values)} onCancel={onCancel}>
      {values.servers.map((server, index) => (
        <Field key={index} label={t("pve.nd.server", { n: index + 1 })} error={message(String(index), errors.servers[index])}>
          {(tie) => <Input {...tie} {...text} className="font-mono" value={server} onBlur={() => leave(String(index))} onChange={(event) => setValues((known) => ({ ...known, servers: known.servers.map((entry, at) => (at === index ? event.target.value : entry)) }))} />}
        </Field>
      ))}
      <Field label={t("pve.nd.search")} error={message("search", errors.search)}>
        {(tie) => <Input {...tie} {...text} className="font-mono" value={values.search} onBlur={() => leave("search")} onChange={(event) => setValues((known) => ({ ...known, search: event.target.value }))} />}
      </Field>
    </FormFrame>
  );
}

export function TimezoneForm({ node, timezone, initial, onSubmit, onCancel }: { node: string; timezone: string | null; initial?: string; onSubmit(timezone: string): void; onCancel(): void }) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(initial ?? timezone ?? "");
  const [text, setText] = useState("");
  const words = text.trim().toLowerCase().replace(/\s+/g, "_");
  const known = timezones();
  // A name the browser does not list, such as an old one, is still the one of the node.
  const all = timezone && !known.includes(timezone) ? [timezone, ...known] : known;
  const found = all.filter((zone) => zone.toLowerCase().includes(words));
  return (
    <FormFrame title={t("pve.nd.timezoneOf", { name: node })} ready={chosen !== "" && chosen !== timezone} onSubmit={() => onSubmit(chosen)} onCancel={onCancel}>
      <Field label={t("pve.nd.find")} help={found.length ? undefined : t("pve.nd.noZone")}>
        {(tie) => <Input {...tie} type="search" autoComplete="off" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />}
      </Field>
      <Field label={t("pve.nd.timezone")} help={chosen ? t("pve.nd.chosen", { name: chosen }) : undefined}>
        {(tie) => (
          <Select {...tie} size={8} className="h-56 py-1 pr-2" value={found.includes(chosen) ? chosen : ""} onChange={(event) => setChosen(event.target.value)}>
            {/* Without it the list marks its first row, which then cannot be chosen by a click. */}
            {found.includes(chosen) ? null : <option value="" hidden />}
            {found.map((zone) => (
              <option key={zone} value={zone} className="rounded-sm px-2 py-1">
                {zone}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </FormFrame>
  );
}

type NodeNetworkDialogProps = {
  connection: string;
  node: string;
  onClose(changed: boolean): void;
} & ({ dns: ProxmoxNodeReads["dns"]["dns"] } | { timezone: string | null });

export function NodeNetworkDialog(props: NodeNetworkDialogProps) {
  const { connection, node, onClose } = props;
  const { t } = useI18n();
  const [dns, setDns] = useState<DnsValues>();
  const [zone, setZone] = useState<string>();
  const [planned, setPlanned] = useState<OperationRequest>();
  // A run that failed may have changed something: leaving the form then reads the node again.
  const [ran, setRan] = useState(false);
  const ofDns = "dns" in props;
  const leave = () => onClose(ran);
  if (planned) {
    return (
      <NodeOperation
        title={t(ofDns ? "pve.nd.dnsOf" : "pve.nd.timezoneOf", { name: node })}
        request={planned}
        body={(plan) => <NetworkBody plan={plan} />}
        done={({ changed }) => ({ text: changed === false ? t("pve.nd.nothing") : t(ofDns ? "pve.nd.dnsDone" : "pve.nd.timeDone", { name: node }) })}
        onEnd={(end) => {
          if (end === "done") return onClose(true);
          if (end === "failed") setRan(true);
          setPlanned(undefined);
        }}
      />
    );
  }
  return ofDns ? (
    <DnsForm
      node={node}
      dns={props.dns}
      initial={dns}
      onSubmit={(values) => {
        setDns(values);
        setPlanned(dnsRequest(connection, node, start(props.dns), values));
      }}
      onCancel={leave}
    />
  ) : (
    <TimezoneForm
      node={node}
      timezone={props.timezone}
      initial={zone}
      onSubmit={(timezone) => {
        setZone(timezone);
        setPlanned(timezoneRequest(connection, node, timezone));
      }}
      onCancel={leave}
    />
  );
}
