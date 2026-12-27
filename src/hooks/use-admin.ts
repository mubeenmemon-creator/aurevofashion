import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export interface AdminState {
  loading: boolean;
  session: Session | null;
  isAdmin: boolean;
}

// Who is signed in and whether they hold the admin role. The role is checked by the database; this only decides
// what to show, and every table refuses non-admins on its own.
export function useAdmin(): AdminState {
  const [state, setState] = useState<AdminState>({ loading: true, session: null, isAdmin: false });

  useEffect(() => {
    let alive = true;
    const check = async (session: Session | null) => {
      if (!session) {
        if (alive) setState({ loading: false, session: null, isAdmin: false });
        return;
      }
      const { data } = await supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" });
      if (alive) setState({ loading: false, session, isAdmin: data === true });
    };
    // Supabase calls made inside this callback can lock, so the check runs just after it.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void check(session), 0);
    });
    void supabase.auth.getSession().then(({ data: current }) => check(current.session));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}
