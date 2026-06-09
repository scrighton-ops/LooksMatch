import { createContext, useContext, useEffect, useState, PropsWithChildren } from "react";
import { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

type AuthState = {
  session: Session | null;
  loading: boolean;
  onboardingComplete: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({} as AuthState);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  async function refreshProfile() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return setOnboardingComplete(false);
    const { data } = await supabase
      .from("profiles")
      .select("onboarding_complete")
      .eq("id", user.id)
      .maybeSingle();
    setOnboardingComplete(Boolean(data?.onboarding_complete));
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      try {
        if (data.session) await refreshProfile();
      } catch (_) {
        // network or schema error — don't block the app
      } finally {
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, s) => {
      setSession(s);
      if (s) await refreshProfile();
      else setOnboardingComplete(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        onboardingComplete,
        refreshProfile,
        signOut: () => supabase.auth.signOut().then(() => {})
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
