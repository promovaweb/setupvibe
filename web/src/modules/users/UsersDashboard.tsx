/**
 * Users Dashboard strip at the top of `/users` (spec 0060, FR-001):
 * renders real operational metrics derived exclusively from `GET /api/v1/users`
 * inside the single `SummaryStrip` with JetBrains Mono tabular figures.
 */
import { SummaryStrip, type StripFigure } from "../../components/data/SummaryStrip.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { UsersSummary } from "./model.ts";

export function UsersDashboard({ summary, checkHref }: { summary: UsersSummary; checkHref: string }) {
  const { t } = useI18n();
  const figures: StripFigure[] = [
    {
      label: t("users.accounts"),
      value: summary.total,
      detail: summary.human > 0 ? t("users.humanDetail", { n: summary.human }) : undefined,
    },
    {
      label: t("users.sudoAdmins"),
      value: summary.hasSudo ? summary.sudo : "—",
      detail: summary.hasSudo
        ? summary.nopasswd > 0
          ? t("users.nopasswdDetail", { n: summary.nopasswd })
          : undefined
        : t("users.sudoFromDetails"),
    },
    summary.hasGroups
      ? {
          label: t("users.dockerGroup"),
          value: summary.docker,
        }
      : {
          label: t("users.interactive"),
          value: summary.interactive,
          detail: t("users.interactiveDetail"),
        },
    {
      label: t("users.pendingLabel"),
      value: summary.pending,
      tone: summary.pending > 0 ? "warn" : "ok",
      detail: summary.checklistTotal > 0 ? t("users.progressOf", { n: summary.checklistOk, m: summary.checklistTotal }) : undefined,
      href: checkHref,
    },
  ];

  return <SummaryStrip label={t("users.dashboard")} figures={figures} style={enter(1)} className="enter-rise" />;
}
