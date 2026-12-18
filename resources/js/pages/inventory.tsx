/**
 * Mockup Inertia page for the Inventory module screen (spec 0082, T008).
 */
import { InventoryPage } from "../../../web/src/modules/inventory/InventoryPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupInventoryPage() {
  return (
    <MockupScreen>
      <InventoryPage />
    </MockupScreen>
  );
}
