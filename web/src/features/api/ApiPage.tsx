/**
 * API screen of the web (spec 0050, FR-002 and FR-003; ViewSpec 0021).
 *
 * The standard page header, a strip with what a person needs before the
 * first call (API version, base address, the openapi.json download and how
 * to authenticate) and the official Swagger UI filling the content area,
 * fluid, with no width cap. The Swagger UI is loaded here and nowhere else
 * (`loadSwaggerUi`), from the files of this service; while it loads the area
 * shows a skeleton, and a failure shows the error with a retry. The session
 * of this browser goes with every call, so "Try it out" needs no key; the
 * Authorize button takes the API key for one visit only.
 */
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { OPENAPI_URL, loadSwaggerUi, swaggerOptions } from "./swagger.ts";

type State = "loading" | "ready" | "failed";

export function ApiPage() {
  const { t } = useI18n();
  const { system } = useApp();
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState("loading");
    loadSwaggerUi()
      .then((bundle) => {
        if (!alive || !host.current) return;
        host.current.replaceChildren();
        bundle(swaggerOptions(host.current));
        setState("ready");
      })
      .catch(() => alive && setState("failed"));
    return () => {
      alive = false;
    };
  }, [attempt]);

  return (
    <>
      <PageHeader title={t("api.title")} description={t("api.sub")} />
      <SummaryStrip
        label={t("api.access")}
        style={enter(1)}
        className="enter-rise"
        figures={[
          { label: t("api.version"), icon: conceptIcon("version"), value: system?.version ?? "-" },
          { label: t("api.base"), icon: conceptIcon("endpoint"), value: <span className="font-mono">/api/v1</span> },
        ]}
      >
        <div className="flex flex-col gap-2 text-sm text-ink-2">
          <a
            href={OPENAPI_URL}
            download="openapi.json"
            className="inline-flex w-fit items-center gap-1.5 rounded-sm font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Download size={16} aria-hidden="true" />
            {t("api.download")}
          </a>
          <p className="measure">{t("api.authSession")}</p>
          <p className="measure">{t("api.authKey")}</p>
        </div>
      </SummaryStrip>
      <section aria-label={t("api.explorer")} style={enter(2)} className="enter-rise min-w-0">
        {state === "loading" ? (
          <div aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : null}
        {state === "failed" ? (
          <ErrorNote className="rounded-lg border border-rule bg-raised p-4" message={t("api.failed")} hint={t("api.failedHint")} retryLabel={t("app.retry")} onRetry={() => setAttempt((n) => n + 1)} />
        ) : null}
        <div ref={host} data-swagger-host="" className={state === "ready" ? "sv-swagger w-full min-w-0" : "sv-swagger hidden w-full min-w-0"} />
      </section>
    </>
  );
}
