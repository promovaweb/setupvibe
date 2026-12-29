/**
 * Put a tag on the marked machines, or take it off (spec 0108, T030). The form
 * asks only the tag, with the ones in use as suggestions; its plan shows each
 * machine with its tags before and after, and the ones that do not change.
 */
import { useId } from "react";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGroupSelector, ProxmoxTagPlan } from "../../lib/types.ts";
import type { AccessErrors } from "./access.ts";
import { FormDialog, Section, useAccessForm } from "./AccessForm.tsx";
import { machine, TAG_NAME, tagRequest } from "./groups.ts";
import { GroupMachines, GroupOperation } from "./GroupParts.tsx";

interface TagDialogProps {
  connection: string;
  action: "add" | "remove";
  selector: ProxmoxGroupSelector;
  /** How many machines are marked, for the title. */
  count: number;
  /** The tags in use, offered while typing. */
  suggestions?: readonly string[];
  /** The datacenter limits who may create tags. */
  restricted?: boolean;
  onClose(changed: boolean): void;
}

export const tagTitle = (action: "add" | "remove", n: number, t: ReturnType<typeof useI18n>["t"]) => t(action === "add" ? (n === 1 ? "pve.gr.tagAddOne" : "pve.gr.tagAddT") : n === 1 ? "pve.gr.tagRemoveOne" : "pve.gr.tagRemoveT", { n });

/** Each machine that changes, with its tags before and after. */
export function TagChanges({ plan }: { plan: ProxmoxTagPlan }) {
  const { t } = useI18n();
  const list = (tags: readonly string[]) => (tags.length ? tags.join(", ") : t("pve.gr.noTag"));
  return (
    <>
      {plan.changes.length ? (
        <Section title={t("pve.sg.changes")}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-rule text-ink-2">
                  {["pve.gr.machine", "pve.gr.before", "pve.gr.after"].map((key) => (
                    <th key={key} scope="col" className="py-1.5 pr-3 font-medium last:pr-0">
                      {t(key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plan.changes.map((change) => (
                  <tr key={change.vmid} className="border-b border-rule align-top last:border-b-0">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      {machine(change)}
                    </th>
                    <td className="py-2 pr-3 text-ink-2">{list(change.before)}</td>
                    <td className="py-2">{list(change.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}
      <GroupMachines label={t("pve.gr.tagSkipped")} rows={plan.skipped.map((entry) => ({ key: entry.vmid, title: machine(entry), meta: t(plan.action === "add" ? "pve.gr.tagSkip.has" : "pve.gr.tagSkip.hasNot") }))} />
    </>
  );
}

export function TagDialog({ connection, action, selector, count, suggestions = [], restricted, onClose }: TagDialogProps) {
  const { t } = useI18n();
  const listId = useId();
  const state = useAccessForm<{ tag: string }>({ tag: "" }, (values): AccessErrors => (!values.tag.trim() ? { tag: "pve.gr.tagHelp" } : TAG_NAME.test(values.tag.trim()) ? {} : { tag: "pve.gr.tagBad" }), onClose);
  const { values, planned } = state;
  const title = tagTitle(action, count, t);
  if (planned) {
    const tag = planned.tag.trim();
    return (
      <GroupOperation<ProxmoxTagPlan>
        title={title}
        request={tagRequest(connection, action, tag, selector)}
        nothing={(plan) => plan.changes.length === 0}
        nothingKey="pve.gr.tagNothing"
        body={(plan) => (
          <>
            <TagChanges plan={plan} />
            {restricted ? <p className="text-sm text-ink-2">{t("pve.gr.restricted")}</p> : null}
          </>
        )}
        done={(plan) => t("pve.gr.tagDone", { name: tag, n: plan?.changes.length ?? count })}
        onEnd={state.end}
      />
    );
  }
  return (
    <FormDialog title={title} state={state} editing={false} ready={state.valid} onSubmit={() => state.submit({ tag: values.tag.trim() })}>
      <Field label={t("pve.gr.tag")} help={suggestions.length ? t("pve.gr.tagSuggest", { names: suggestions.join(", ") }) : t("pve.gr.tagHelp")} error={state.message("tag")} className="min-w-0">
        {(tie) => (
          <Input
            {...tie}
            name="tag"
            list={suggestions.length ? listId : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={values.tag}
            onChange={(event) => state.set({ tag: event.target.value.toLowerCase() }, "tag")}
            onBlur={() => state.leaveField("tag")}
          />
        )}
      </Field>
      {suggestions.length ? (
        <datalist id={listId}>
          {suggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      ) : null}
    </FormDialog>
  );
}
