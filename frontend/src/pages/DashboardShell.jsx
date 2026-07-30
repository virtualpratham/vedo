import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { logout } from "../lib/api";
import { SignOut, VinylRecord, House, Plus } from "@phosphor-icons/react";
import ThemeToggle from "../components/ThemeToggle";

export default function DashboardShell({ children, active = "home" }) {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    setUser(null);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#05050A] text-white flex">
      <aside className="hidden lg:flex flex-col w-64 border-r border-white/10 bg-[#0A0A10] p-6">
        <Link to="/" className="flex items-center gap-2 mb-10">
          <div className="w-8 h-8 rounded bg-[#E11D48] flex items-center justify-center">
            <VinylRecord weight="fill" size={20} className="text-black" />
          </div>
          <span className="font-display font-black tracking-tight">VEDO<span className="text-[#E11D48]">.</span></span>
        </Link>
        <nav className="flex flex-col gap-1 text-sm">
          <Link to="/dashboard" data-testid="side-home" className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${active === "home" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"}`}>
            <House size={18} /> Dashboard
          </Link>
          {user?.role === "artist" && (
            <Link to="/apply" data-testid="side-apply" className="flex items-center gap-3 px-3 py-2 rounded-md text-zinc-400 hover:text-white hover:bg-white/5">
              <Plus size={18} /> New project
            </Link>
          )}
        </nav>
        <div className="mt-auto pt-6 border-t border-white/10">
          <div className="flex items-center gap-3 mb-3">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-9 h-9 rounded-full" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#E11D48] flex items-center justify-center text-sm font-bold">{user?.name?.[0] || "U"}</div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user?.name}</div>
              <div className="text-xs text-zinc-500 uppercase tracking-wider">{user?.role}</div>
            </div>
          </div>
          <button data-testid="logout-btn" onClick={onLogout} className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white">
            <SignOut size={14} /> Sign out
          </button>
          <div className="mt-3"><ThemeToggle /></div>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <div className="lg:hidden border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <Link to="/" className="font-display font-black">VEDO<span className="text-[#E11D48]">.</span></Link>
          <button onClick={onLogout} className="text-xs text-zinc-400">Sign out</button>
        </div>
        {children}
      </main>
    </div>
  );
}
