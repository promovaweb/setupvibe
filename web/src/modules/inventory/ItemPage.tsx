/**
 * Old address of the screen of one item, /inventory/:id (spec 0042). Since
 * spec 0052 the sheet of an item opens in a drawer over the list, so this
 * address leads there: it is replaced, without a new history entry, by
 * /inventory?status=all&item=<id>. Links saved before keep working, and an
 * id the inventory does not have opens the drawer with its own notice.
 */
import { Redirect, useParams } from "wouter";

export function ItemPage() {
  const { id = "" } = useParams<{ id: string }>();
  return <Redirect to={`/inventory?status=all&item=${encodeURIComponent(id)}`} replace />;
}
