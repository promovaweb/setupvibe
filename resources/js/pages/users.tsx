/**
 * Mockup Inertia page for the Users module screen (spec 0082, T008).
 */
import { UsersPage } from "../../../web/src/modules/users/UsersPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupUsersPage() {
  return (
    <MockupScreen>
      <UsersPage />
    </MockupScreen>
  );
}
