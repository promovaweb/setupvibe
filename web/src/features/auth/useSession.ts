/**
 * Session of the signed-in person, for the screens: the two access switches
 * and the sign-out. The PIN of spec 0039 has no user name. The state itself lives in app/state.tsx.
 */
import { useApp } from "../../app/state.tsx";

export function useSession() {
  const { session, signOut, setAccess } = useApp();
  return {
    apiEnabled: session?.apiEnabled ?? false,
    dockerEnabled: session?.dockerEnabled ?? false,
    signOut,
    setAccess,
  };
}
