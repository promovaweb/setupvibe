/**
 * One generated secret, the API key or the MCP URL (spec 0033, FR-012): its
 * prefix, when it was created and last used, and the actions to generate
 * and to revoke. Generating over an existing secret and revoking both ask
 * first. The value is never kept here: it goes straight to the reveal
 * dialog and nowhere else.
 */
import { useState } from "react";
import { KeyRound, Link2, RefreshCw, Trash2 } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { AlertDialog } from "../../components/ui/dialog.tsx";
import { ApiError } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { SecretInfo } from "../../lib/types.ts";
import { SecretRevealDialog } from "./SecretRevealDialog.tsx";

interface SecretCardProps {
  kind: "key" | "url";
  info: SecretInfo;
  /** Sentence shown in place of the generate button, when generating is not possible. */
  blocked?: string;
  generate(): Promise<{ value: string; info: SecretInfo }>;
  revoke(): Promise<void>;
  onChange(info: SecretInfo): void;
}

export function SecretCard({ kind, info, blocked, generate, revoke, onChange }: SecretCardProps) {
  const { t, language } = useI18n();
  const [asking, setAsking] = useState<"replace" | "revoke">();
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState<string>();
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string }>();
  const Name = kind === "key" ? "Key" : "Url";

  const run = async (action: "generate" | "revoke") => {
    setBusy(true);
    setNote(undefined);
    try {
      if (action === "generate") {
        const created = await generate();
        onChange(created.info);
        setRevealed(created.value);
      } else {
        await revoke();
        onChange({ exists: false });
        setNote({ tone: "ok", text: t("secret.revoked") });
      }
    } catch (caught) {
      if (!(caught instanceof ApiError && caught.status === 401)) setNote({ tone: "error", text: t("secret.error") });
    } finally {
      setBusy(false);
      setAsking(undefined);
    }
  };

  return (
    <div data-secret={kind} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 font-semibold">
          {kind === "key" ? <KeyRound size={16} aria-hidden="true" className="text-ink-2" /> : <Link2 size={16} aria-hidden="true" className="text-ink-2" />}
          {t(kind === "key" ? "secret.apiKey" : "secret.mcpUrl")}
        </h3>
        <StatusBadge tone={info.exists ? "ok" : "off"}>{t(info.exists ? "secret.active" : "secret.absent")}</StatusBadge>
      </div>
      {info.exists ? (
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm">
          <dt className="text-ink-2">{t("secret.prefix")}</dt>
          <dd className="font-mono">{info.prefix}</dd>
          <dt className="text-ink-2">{t("secret.created")}</dt>
          <dd className="num">{info.createdAt ? dateTime(info.createdAt, language) : ""}</dd>
          <dt className="text-ink-2">{t("secret.lastUsed")}</dt>
          <dd className="num">{info.lastUsedAt ? dateTime(info.lastUsedAt, language) : t("secret.never")}</dd>
        </dl>
      ) : (
        <p className="text-sm text-ink-2">{t("secret.none")}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {blocked ? (
          <p className="text-sm text-ink-2">{blocked}</p>
        ) : (
          <Button busy={busy && !asking} onClick={() => (info.exists ? setAsking("replace") : void run("generate"))}>
            {info.exists ? <RefreshCw size={16} aria-hidden="true" /> : kind === "key" ? <KeyRound size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
            {t(`secret.generate${Name}`)}
          </Button>
        )}
        {info.exists ? (
          <Button variant="danger" onClick={() => setAsking("revoke")}>
            <Trash2 size={16} aria-hidden="true" />
            {t(`secret.revoke${Name}`)}
          </Button>
        ) : null}
        {note ? (
          <span role={note.tone === "ok" ? "status" : "alert"} className={`text-sm ${note.tone === "ok" ? "text-ok" : "text-error"}`}>
            {note.text}
          </span>
        ) : null}
      </div>
      {asking ? (
        <AlertDialog
          title={t(`secret.${asking}.title`)}
          body={t(asking === "replace" ? "secret.replace.body" : `secret.revoke${Name}.body`)}
          confirmLabel={t("settings.confirm")}
          cancelLabel={t("settings.cancel")}
          destructive
          busy={busy}
          onConfirm={() => void run(asking === "replace" ? "generate" : "revoke")}
          onCancel={() => setAsking(undefined)}
        />
      ) : null}
      {revealed ? <SecretRevealDialog title={t(kind === "key" ? "secret.reveal.key" : "secret.reveal.url")} value={revealed} onClose={() => setRevealed(undefined)} /> : null}
    </div>
  );
}
