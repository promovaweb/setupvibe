/**
 * Session of the signed-in person, for the screens: the user name, the two
 * access switches and the sign-out. The state itself lives in app/state.tsx.
 */
import { useApp } from "../../app/state.tsx";

export function useSession() {
  const { session, signOut, setAccess } = useApp();
  return {
    username: session?.username ?? "",
    apiEnabled: session?.apiEnabled ?? false,
    dockerEnabled: session?.dockerEnabled ?? false,
    signOut,
    setAccess,
  };
}
