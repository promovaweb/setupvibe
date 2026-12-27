/** TLS certificates of a node (spec 0106, T029): who issued each one, its names and how long it still lasts. A private key never comes here. */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { shortDate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { certificateText, certificateTone, nameOf } from "./node.ts";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";

export function NodeCertificates({ connection, node, load }: NodePart) {
  const { t, language } = useI18n();
  const resource = useNodeResource(() => load(connection, node, "certificates"), [connection, node]);
  return (
    <NodeRegion node={node} resource={resource} rows={6}>
      {({ certificates }) =>
        certificates.length ? (
          <div className="grid items-start gap-gutter xl:grid-cols-2">
            {certificates.map((certificate, index) => {
              const id = `sv-nd-certificate-${index}`;
              return (
                <Panel key={certificate.file} aria-labelledby={id} className="h-auto min-w-0">
                  <PanelHeader id={id} title={certificate.file} icon={conceptIcon("security")}>
                    <StatusBadge tone={certificateTone(certificate.state)}>{certificateText(certificate, t)}</StatusBadge>
                  </PanelHeader>
                  <div className="p-4">
                    <Facts
                      stack
                      short
                      rows={[
                        [t("pve.nd.issuer"), nameOf(certificate.issuer)],
                        [t("pve.nd.subject"), nameOf(certificate.subject)],
                        [
                          t("pve.nd.names"),
                          certificate.names.length ? (
                            <span className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
                              {certificate.names.map((name) => (
                                <span key={name} className="break-all">
                                  {name}
                                </span>
                              ))}
                            </span>
                          ) : undefined,
                        ],
                        [t("pve.nd.validFrom"), <span className="num">{shortDate(certificate.notBefore ?? undefined, language) || "—"}</span>],
                        [t("pve.nd.validTo"), <span className="num">{shortDate(certificate.notAfter ?? undefined, language) || "—"}</span>],
                        [t("pve.nd.daysLeft"), certificate.daysLeft === null ? undefined : <span className="num">{Math.max(0, certificate.daysLeft)}</span>],
                        [t("pve.nd.fingerprint"), certificate.fingerprint ? <span className="font-mono text-xs break-all">{certificate.fingerprint}</span> : undefined],
                      ]}
                    />
                  </div>
                </Panel>
              );
            })}
          </div>
        ) : (
          <EmptyNote icon={conceptIcon("security")} title={t("pve.nd.noCertificates")} />
        )
      }
    </NodeRegion>
  );
}
