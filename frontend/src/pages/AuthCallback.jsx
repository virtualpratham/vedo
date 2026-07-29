import React, { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function AuthCallback() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    const hash = location.hash || window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    if (!match) { navigate("/", { replace: true }); return; }
    const session_id = match[1];

    (async () => {
      try {
        const { data } = await api.post("/auth/session", { session_id });
        setUser(data.user);
        // clear the hash
        window.history.replaceState(null, "", window.location.pathname);
        const dest = data.user.role === "owner" ? "/admin" : data.user.role === "staff" ? "/studio" : "/dashboard";
        navigate(dest, { replace: true, state: { user: data.user } });
      } catch (e) {
        console.error(e);
        navigate("/", { replace: true });
      }
    })();
  }, [location.hash, navigate, setUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05050A]">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-2 border-white/10 border-t-[#E11D48] animate-spin mx-auto" />
        <p className="mt-6 text-zinc-400 font-display tracking-widest text-xs uppercase">Signing you in…</p>
      </div>
    </div>
  );
}
