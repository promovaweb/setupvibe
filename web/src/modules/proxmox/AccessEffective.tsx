/**
 * What a user or a token of Proxmox can really do (spec 0101), with what comes
 * from groups and from the paths above. It is read only when asked, on every
 * path or on one: Proxmox answers the path, so one that only inherits has an
 * answer too. Proxmox does not tell it of a group.
 */
import { useId, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxEffectiveData } from "../../lib/types.ts";
import { Part, PrivilegeFacts } from "./AccessParts.tsx";
import { isPath, pathOptions, type AccessPlaces } from "./access.ts";
import { failureKey, failureKind } from "./model.ts";

export type LoadEffective = (connection: string, subject: string, path?: string) => Promise<ProxmoxEffectiveData>;

interface EffectiveProps {
  connection: string;
  /** `user@realm` or `user@realm!token`. */
  subject: string;
  /** Changes when the list is read again; an open answer follows it. */
  version: unknown;
  load: LoadEffective;
}

export function AccessEffective({ places, ...props }: EffectiveProps & { places: AccessPlaces }) {
  const { t } = useI18n();
  const pathsId = useId();
  const [path, setPath] = useState("");
  const [wrong, setWrong] = useState(false);
  const [asked, setAsked] = useState<{ path: string; turn: number }>();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const wanted = path.trim();
    const valid = wanted === "" || isPath(wanted);
    setWrong(!valid);
    if (valid) setAsked((last) => ({ path: wanted, turn: (last?.turn ?? 0) + 1 }));
  };
  return (
    <Part title={t("pve.ac.effective")}>
      {(id) => (
        <>
          <form noValidate onSubmit={submit} className="flex flex-col items-start gap-2">
            <Field label={t("pve.ac.effectivePath")} help={t("pve.ac.h.effectivePath")} error={wrong ? t("pve.ac.e.effectivePath") : undefined} className="w-full min-w-0">
              {(tie) => (
                <Input
                  {...tie}
                  name="path"
                  list={pathsId}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="/vms/100"
                  value={path}
                  onChange={(event) => {
                    setPath(event.target.value);
                    setWrong(false);
                  }}
                />
              )}
            </Field>
            <datalist id={pathsId}>
              {pathOptions(places).map((option) => (
                <option key={option.value} value={option.value} label={option.label} />
              ))}
            </datalist>
            <Button type="submit">{t("pve.ac.effectiveSee")}</Button>
          </form>
          {asked ? <Held key={asked.turn} {...props} path={asked.path} labelledBy={id} /> : null}
        </>
      )}
    </Part>
  );
}

function Held({ connection, subject, version, load, path, labelledBy }: EffectiveProps & { path: string; labelledBy: string }) {
  const { t } = useI18n();
  const [failure, setFailure] = useState<unknown>();
  const read = useResource(async () => {
    try {
      return await load(connection, subject, path || undefined);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, subject, path, version]);
  const reason = failureKey(failureKind(failure));
  const forbidden = reason === "pve.err.forbidden";
  return (
    <RegionState
      loading={read.loading}
      failed={read.failed}
      ready={read.data !== undefined}
      empty={read.data?.paths.length === 0}
      skeleton={
        <div className="flex flex-col gap-2 pt-2">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      }
      error={t(forbidden ? "pve.ac.effectiveForbidden" : reason)}
      errorHint={t(forbidden ? "pve.ac.forbidden.effective" : `${reason}.fix`)}
      onRetry={read.reload}
      whenEmpty={
        <div role="status" className="flex flex-col gap-1 pt-2 text-sm">
          <p className="font-medium wrap-anywhere">{t(path ? "pve.ac.nothingOn" : "pve.ac.nothingHeld", { name: subject, path })}</p>
          <p className="text-ink-2">{t("pve.ac.nothingBody")}</p>
        </div>
      }
    >
      <p className="pt-2 text-sm text-ink-2">{t("pve.ac.effectiveAbout")}</p>
      <ul aria-labelledby={labelledBy} className="flex flex-col gap-4">
        {read.data?.paths.map(({ path: at, privs, notPropagated }) => (
          <li key={at} className="flex min-w-0 flex-col gap-1.5">
            <h4 className="text-sm font-medium wrap-anywhere">{at}</h4>
            <PrivilegeFacts privileges={privs} more={notPropagated.length ? [[t("pve.ac.reach"), notPropagated.length === privs.length ? t("pve.ac.onlyPath") : t("pve.ac.onlyPathSome", { names: notPropagated.join(", ") })]] : []} />
          </li>
        ))}
      </ul>
    </RegionState>
  );
}
