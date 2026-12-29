/**
 * SSH host identity confirmation page (`/machines/:name/trust`, spec 0118, T059, AC-037).
 *
 * Scans the host fingerprint via dry-run operation (`machines trust <name>`),
 * displays the fingerprint(s) for verification, and confirms only by sending
 * `--fingerprint <SHA256:...>` (DEC-007). A run takes only the plan of the
 * same options, so the confirmation asks a second plan, with the fingerprint:
 * the host is read again and a key that changed in between is refused.
 * When host identity changed, halts cleanly with no ignore option.
 */
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { HostFingerprint } from "../../components/machines/HostFingerprint.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineTrustPlanData, OperationView } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { followToEnd } from "./model.ts";
import "./messages.ts";

function extractTrustData(view: OperationView): MachineTrustPlanData | null {
  const raw = (view.plan as { data?: Record<string, unknown> } | null)?.data;
  if (!raw) return null;
  const nested = (raw.plan && typeof raw.plan === "object" ? raw.plan : raw) as MachineTrustPlanData;
  return nested;
}

export function MachineTrustPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);

  const [loading, setLoading] = useState(true);
  const [trustData, setTrustData] = useState<MachineTrustPlanData | null>(null);
  const [changed, setChanged] = useState<{ message: string; hint?: string | null } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  /** Shows why a plan or a run ended without success; a changed identity has a screen of its own. */
  const refused = useCallback(
    (view: OperationView) => {
      const err = view.result?.error as { message?: string; details?: { reason?: string; hint?: string } } | undefined;
      if (err?.details?.reason === "identity-changed") setChanged({ message: err.message ?? "", hint: err.details.hint ?? null });
      else setErrorMsg(err?.message || t("mach.unavailableBody"));
    },
    [t],
  );

  const scan = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setChanged(null);
    try {
      const planned = await api.plan({ command: ["machines", "trust"], args: [name] });
      if (planned.status === "failed") {
        refused(planned);
        return;
      }
      setTrustData(extractTrustData(planned));
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setLoading(false);
    }
  }, [name, t, refused]);

  useEffect(() => {
    void scan();
  }, [scan]);

  const confirmTrust = async (fingerprint: string) => {
    setConfirming(true);
    setErrorMsg(null);
    try {
      const request = { command: ["machines", "trust"], args: [name], options: { fingerprint } };
      const planned = await api.plan(request);
      if (planned.status === "failed") return refused(planned);
      const ended = await followToEnd(await api.run(request, planned.id));
      if (ended.status !== "succeeded") return refused(ended);
      navigate(`/machines/${encodeURIComponent(name)}`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("mach.trust.title", { name })}
        description={t("mach.trust.sub")}
        icon={ShieldCheck}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => void scan()} disabled={loading}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("mach.trust.scanBtn")}
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/machines/${encodeURIComponent(name)}`}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.back")}
              </Link>
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-44 max-w-xl" />
      ) : changed ? (
        <div style={enter(1)} className="enter-rise">
          <HostFingerprint machineName={name} changed={changed} />
        </div>
      ) : errorMsg ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={errorMsg}
          action={
            <Button type="button" variant="outline" onClick={() => void scan()}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : (
        <div style={enter(1)} className="enter-rise flex flex-col gap-4">
          <HostFingerprint
            machineName={name}
            alreadyTrusted={trustData?.alreadyTrusted}
            fingerprint={trustData?.fingerprint}
            keys={trustData?.keys ?? []}
            confirming={confirming}
            onConfirm={(fp) => void confirmTrust(fp)}
            onCancel={() => navigate(`/machines/${encodeURIComponent(name)}`)}
          />
        </div>
      )}
    </>
  );
}
