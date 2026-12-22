import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AuthScreen from "../components/AuthScreen/AuthScreen";
import { getAuthStatus, logout } from "../service/authApi";
import { adoptStorage } from "../service/userStorage";
import { AuthContext } from "./AuthContext";

/*
 * Nothing else in the app is mounted until someone is signed in, so no screen or background
 * poll asks for data it would be refused.
 */
export default function AuthProvider({ children }) {
  const [status, setStatus] = useState(null);
  const [failed, setFailed] = useState(false);
  const signedIn = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const next = await getAuthStatus();
      // Whoever signs in next must not see what was held in memory for the last person.
      if (signedIn.current && next.user?.id !== signedIn.current) {
        window.location.assign("/");
        return;
      }
      signedIn.current = next.user?.id ?? null;
      if (next.user) adoptStorage(next.user.id);
      setStatus(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(first);
  }, [refresh]);

  const user = status?.user ?? null;

  // A session can end at any time (signed out elsewhere, disabled, expired). Any request then
  // answers 401, and that sends the app back to the sign-in screen.
  useEffect(() => {
    if (!user) return undefined;

    const original = window.fetch;
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (response.status === 401) refresh();
      return response;
    };

    return () => {
      window.fetch = original;
    };
  }, [user, refresh]);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      // A full reload drops everything held in memory for this person.
      window.location.assign("/");
    }
  }, []);

  const value = useMemo(
    () => ({ user, isAdmin: user?.role === "ADMIN", refresh, signOut }),
    [user, refresh, signOut],
  );

  const ready = user && !user.mustChangePassword && !user.recoveryCodeNeeded;

  return (
    <AuthContext.Provider value={value}>
      {ready ? (
        children
      ) : (
        <AuthScreen status={status} failed={failed} onDone={refresh} onSignOut={signOut} />
      )}
    </AuthContext.Provider>
  );
}
