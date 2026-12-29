/** The templates of playbook (spec 0113): what each one does, what it uses and which change who can enter the server. The whole card opens its page. */
import { LayoutTemplate } from "lucide-react";
import { Link } from "wouter";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleText } from "../../lib/types.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls, type Target } from "./ansible.ts";
import { CARD_LINK, ReadFailure, useRead } from "./parts.tsx";
import { templateHref } from "./routes.ts";

/** A text of the service in the language of the page. */
export const wordsIn = (language: string) => (text: AnsibleText) => text[language === "pt-BR" ? "pt-BR" : "en"];

export function TemplatesTab({ target, calls = CALLS }: { target: Target; calls?: AnsibleCalls }) {
  const { t, language } = useI18n();
  const words = wordsIn(language);
  const list = useRead(() => calls.read(target.project, "templates"), [target.project]);
  if (list.failed && !list.data) return <ReadFailure refusal={list.refusal} message={t("ans.tp.error")} onRetry={list.reload} />;
  return (
    <>
      <p className="measure text-ink-2">{t("ans.tp.intro")}</p>
      <RegionState
        loading={list.loading}
        failed={list.failed}
        ready={list.data !== undefined}
        skeleton={
          <div className="grid gap-gutter md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-44 w-full" />
            ))}
          </div>
        }
        error={t("ans.tp.error")}
        onRetry={list.reload}
      >
        <ul aria-label={t("ans.tp.list")} className="grid gap-gutter md:grid-cols-2 xl:grid-cols-3">
          {(list.data?.templates ?? []).map((template) => (
            <li key={template.id} className="relative flex min-w-0 flex-col items-start gap-3 rounded-lg border border-rule bg-raised p-4 transition-colors duration-(--dur-micro) hover:border-rule-strong hover:bg-well">
              <div className="flex min-w-0 items-start gap-2">
                <LayoutTemplate size={16} aria-hidden="true" className="mt-1 shrink-0 text-muted" />
                <Link href={templateHref(target, template.id)} className={`${CARD_LINK} font-display text-base font-bold`}>
                  {words(template.title)}
                </Link>
              </div>
              <p className="text-sm text-ink-2">{words(template.summary)}</p>
              {template.changesAccess ? <StatusBadge tone="warn">{t("ans.tp.access")}</StatusBadge> : null}
              <div className="mt-auto flex flex-wrap items-baseline gap-x-2 text-sm text-ink-2">
                <span>{t("ans.tp.collections")}</span>
                {template.collections.length ? <Meta className="font-mono text-code" items={template.collections.map((entry) => entry.name)} /> : <span>{t("ans.tp.noCollections")}</span>}
              </div>
            </li>
          ))}
        </ul>
      </RegionState>
    </>
  );
}
