/**
 * Uniform card grid of Linux accounts (spec 0060, FR-002):
 * 1 column on phones, 2 on medium viewports (`lg:`), 3 at most on wide screens (`xl:`).
 * Each card shows an initials avatar, display name, login, UID, sudo role, groups/shell
 * and a Details link to `/users/<login>`.
 */
import { Eye, Terminal } from "lucide-react";
import { Link } from "wouter";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { LinuxAccount } from "../../lib/types.ts";
import { displayName, isInteractiveShell, isSudoAccount, sudoKey, userInitials } from "./model.ts";

export function UserCardGrid({ accounts }: { accounts: readonly LinuxAccount[] }) {
  const { t } = useI18n();

  return (
    <div data-users-grid="" data-layout="fluid" className="grid grid-cols-1 gap-gutter lg:grid-cols-2 xl:grid-cols-3">
      {accounts.map((account) => {
        const title = displayName(account);
        const initials = userInitials(account);
        const sudo = sudoKey(account.sudo);
        const admin = isSudoAccount(account);
        const interactive = isInteractiveShell(account.shell);
        const groups = account.groups ?? [];
        const visibleGroups = groups.slice(0, 4);
        const extraGroups = groups.length - visibleGroups.length;
        const href = `/users/${encodeURIComponent(account.name)}`;

        return (
          <article
            key={account.name}
            data-user-card={account.name}
            className="flex h-full min-w-0 flex-col justify-between gap-4 rounded-lg border border-rule bg-raised p-4"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex size-10 shrink-0 items-center justify-center rounded-md border font-display text-sm font-bold ${
                      admin ? "border-accent-line bg-accent-soft text-accent" : "border-rule bg-well text-ink"
                    }`}
                  >
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base leading-tight font-bold text-ink">{title}</h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-2">
                      <span className="font-mono">@{account.name}</span>
                      <span className="num text-muted">UID {account.uid}</span>
                    </div>
                  </div>
                </div>
                {sudo ? (
                  <StatusBadge tone={account.sudo === "none" ? "off" : "ok"}>{t(sudo)}</StatusBadge>
                ) : (
                  <StatusBadge tone={interactive ? "ok" : "off"}>{t(interactive ? "users.shellOnly" : "users.shellLocked")}</StatusBadge>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-ink-2">
                <Terminal size={14} aria-hidden="true" className="shrink-0 text-muted" />
                <span className="truncate font-mono" title={account.shell}>
                  {account.shell}
                </span>
              </div>

              {visibleGroups.length ? (
                <div className="flex flex-wrap gap-1.5" aria-label={t("accounts.groups")}>
                  {visibleGroups.map((group) => (
                    <span key={group} className="rounded-sm border border-rule bg-well px-2 py-0.5 font-mono text-xs text-ink-2">
                      {group}
                    </span>
                  ))}
                  {extraGroups > 0 ? (
                    <span className="num rounded-sm border border-rule bg-well px-2 py-0.5 text-xs text-muted">
                      {t("users.moreGroups", { n: extraGroups })}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-rule pt-3">
              <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-muted" title={account.home}>
                {(() => {
                  const HomeIcon = conceptIcon("home");
                  return <HomeIcon size={13} aria-hidden="true" className="shrink-0" />;
                })()}
                <span className="truncate">{account.home}</span>
              </span>
              <Button asChild variant="outline" size="md">
                <Link href={href}>
                  <Eye size={15} aria-hidden="true" />
                  {t("users.details")}
                </Link>
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
