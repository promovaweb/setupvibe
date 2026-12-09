/**
 * Subpage dispatcher under `/inventory/:id`:
 * - `/inventory/kit-<id>` opens the dedicated bundle page (spec 0058, DEC-002),
 *   one level below `/inventory`, without colliding with item ids such as
 *   `python`, `go`, `rust` or `ruby`.
 * - `/inventory/<id>` keeps the legacy item address (spec 0042 / spec 0052),
 *   redirecting with `replace` to `/inventory?status=all&item=<id>`.
 */
import { Redirect, useParams } from "wouter";
import { BundlePage } from "./BundlePage.tsx";

const KIT_PREFIX = "kit-";

export function ItemPage() {
  const { id = "" } = useParams<{ id: string }>();
  if (id.startsWith(KIT_PREFIX)) return <BundlePage kitId={id.slice(KIT_PREFIX.length)} />;
  return <Redirect to={`/inventory?status=all&item=${encodeURIComponent(id)}`} replace />;
}
