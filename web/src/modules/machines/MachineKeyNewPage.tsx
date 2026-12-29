/**
 * Dedicated page for creating a new ed25519 SSH key (`/machines/keys/new`,
 * spec 0118, T059, AC-037, DEC-009).
 *
 * Never creates the key through the API; displays the CLI command with Copy
 * and explains why passphrase creation stays in the terminal.
 */
import { ArrowLeft, KeyRound } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import "./messages.ts";

export function MachineKeyNewPage() {
  const { t } = useI18n();
  const { system } = useApp();
  const edition = system?.edition || "server";

  return (
    <>
      <PageHeader
        title={t("mach.keys.newTitle")}
        description={t("mach.keys.newSub")}
        icon={KeyRound}
        actions={
          <Button variant="outline" asChild>
            <Link href="/machines/keys">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.back")}
            </Link>
          </Button>
        }
      />

      <div style={enter(1)} className="enter-rise max-w-xl">
        <CliCommandCard
          title={t("mach.keys.newCmdTitle")}
          description={t("mach.keys.newWhy")}
          command={`setupvibe ${edition} machines keys create deploy --comment ops@staycloud`}
        />
      </div>
    </>
  );
}
