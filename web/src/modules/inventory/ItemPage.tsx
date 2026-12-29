/**
 * Subpage dispatcher under `/inventory/:id`:
 * - `/inventory/kit-<id>` opens the dedicated bundle page (spec 0058, DEC-002),
 *   one level below `/inventory`, without colliding with item ids such as
 *   `python`, `go`, `rust` or `ruby`.
 * - `/inventory/<id>` opens the dedicated tool detail page (spec 0072),
 *   replacing the old `ItemDrawer` and `?item=<id>` pattern.
 */
import { useParams } from "wouter";
import { decodeSegment } from "../../lib/url.ts";
import { BundlePage } from "./BundlePage.tsx";
import { ToolPage } from "./ToolPage.tsx";

const KIT_PREFIX = "kit-";

export function ItemPage() {
  const { id: rawId = "" } = useParams<{ id: string }>();
  const id = decodeSegment(rawId);
  if (id.startsWith(KIT_PREFIX)) return <BundlePage kitId={id.slice(KIT_PREFIX.length)} />;
  return <ToolPage id={id} />;
}
