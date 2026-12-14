/**
 * Version choice of a language installed by mise, on the item page (spec 0077).
 *
 * Shows the choice (recommended, latest, line:<line> or exact:<version>), the
 * version this machine has or will get and whether the inventory pins it.
 * "Choose version" reads GET /api/v1/languages/:id (the stable lines mise
 * knows) and the choice goes through the OperationDialog as the registered
 * `languages set <id> <choice>`, the command the V key of the TUI item screen
 * runs. Setting a choice installs nothing: the result names the install or
 * update that brings the version.
 */
import { useId, useState } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { LanguageRow } from "../../lib/types.ts";

const VersionIcon = conceptIcon("update");

type Lines = { state: "idle" } | { state: "loading" } | { state: "ready"; options: string[] } | { state: "failed"; message: string };

export function LanguageVersion({ language, onChoose }: { language: LanguageRow; onChoose: (choice: string) => void }) {
  const { t } = useI18n();
  const headingId = useId();
  const selectId = useId();
  const [lines, setLines] = useState<Lines>({ state: "idle" });
  const [choice, setChoice] = useState(language.choice);

  const load = () => {
    setLines({ state: "loading" });
    api.languageVersions(language.id).then(
      (data) => {
        const options = [...new Set(["recommended", "latest", language.choice, ...data.lines.slice(0, 8).map((l) => `line:${l.line}`)])];
        setLines({ state: "ready", options });
      },
      (error: unknown) => setLines({ state: "failed", message: error instanceof Error ? error.message : String(error) }),
    );
  };

  return (
    <Panel data-item-language="" aria-labelledby={headingId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-col">
      <PanelHeader id={headingId} icon={VersionIcon} title={t("inv.langChoice")} />
      <div className="flex flex-col gap-3 p-4 text-sm">
        <p className="m-0 text-ink">
          <span className="font-mono">{language.choice}</span> → <strong className="num font-semibold">{language.effective}</strong>
          <span className="text-muted"> · {t("tool.langRecommended", { version: language.recommended })}</span>
        </p>
        {language.pinned ? null : <p className="m-0 text-xs text-warn">{t("inv.langUnpinned")}</p>}
        {lines.state === "idle" ? (
          <Button variant="outline" className="self-start" onClick={load}>
            {t("key.langVersion")}
          </Button>
        ) : null}
        {lines.state === "loading" ? <p className="m-0 text-xs text-muted" role="status">{t("inv.langLoading")}</p> : null}
        {lines.state === "failed" ? <p className="m-0 text-xs text-danger" role="alert">{lines.message}</p> : null}
        {lines.state === "ready" ? (
          <div className="flex flex-wrap items-end gap-2">
            <label htmlFor={selectId} className="sr-only">
              {t("inv.langChoice")}
            </label>
            <select
              id={selectId}
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
              className="h-9 min-w-40 rounded-md border border-rule bg-well px-2 font-mono text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {lines.options.map((option) => (
                <option key={option} value={option}>
                  {option === "recommended" ? `recommended (${language.recommended})` : option}
                </option>
              ))}
            </select>
            <Button disabled={choice === language.choice} onClick={() => onChoose(choice)}>
              {t("key.langApply")}
            </Button>
          </div>
        ) : null}
        <p className="m-0 text-xs text-ink-2">{t("tool.langHint")}</p>
      </div>
    </Panel>
  );
}
