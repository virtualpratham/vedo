import React from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../lib/AuthContext";
import { logout } from "../../lib/api";
import { ChartLineUp, Waveform, Users, MicrophoneStage, Buildings, CurrencyInr, SignOut, VinylRecord, House, MusicNotes, EnvelopeSimple } from "@phosphor-icons/react";
import ThemeToggle from "../../components/ThemeToggle";

const NAV = [
  { to: "/admin", icon: ChartLineUp, label: "Overview", end: true },
  { to: "/admin/projects", icon: Waveform, label: "Projects" },
  { to: "/admin/artists", icon: MicrophoneStage, label: "Artists" },
  { to: "/admin/staff", icon: Users, label: "Staff" },
  { to: "/admin/studios", icon: Buildings, label: "Studios" },
  { to: "/admin/work", icon: MusicNotes, label: "Work" },
  { to: "/admin/prospects", icon: EnvelopeSimple, label: "Prospects" },
  { to: "/admin/payments", icon: CurrencyInr, label: "Payments" },
];

export default function AdminLayout() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const onLogout = async () => { await logout(); setUser(null); navigate("/"); };

  return (
    <div className="min-h-screen bg-[#05050A] text-white flex">
      <aside className="hidden lg:flex flex-col w-64 border-r border-white/10 bg-[#0A0A10] p-6">
        <Link to="/" className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded bg-[#E11D48] flex items-center justify-center">
            <VinylRecord weight="fill" size={20} className="text-black" />
          </div>
          <span className="font-display font-black tracking-tight">VEDO<span className="text-[#E11D48]">.</span></span>
        </Link>
        <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#E11D48] mb-8">Admin console</div>

        <nav className="flex flex-col gap-1 text-sm">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={`nav-${n.label.toLowerCase()}`}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  isActive ? "bg-[#E11D48] text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <n.icon size={18} weight="duotone" /> {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-6 border-t border-white/10">
          <Link to="/" className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white mb-3">
            <House size={14} /> Public site
          </Link>
          <div className="flex items-center gap-3 mb-3">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-9 h-9 rounded-full" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#E11D48] flex items-center justify-center text-sm font-bold">{user?.name?.[0] || "O"}</div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user?.name}</div>
              <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Owner</div>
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
          <Link to="/" className="font-display font-black">VEDO<span className="text-[#E11D48]">.</span> Admin</Link>
          <button onClick={onLogout} className="text-xs text-zinc-400">Sign out</button>
        </div>
        <div className="lg:hidden border-b border-white/10 overflow-x-auto flex gap-1 px-4 py-2 text-xs">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `whitespace-nowrap px-3 py-1.5 rounded ${isActive ? "bg-[#E11D48] text-white" : "text-zinc-400"}`}>
              {n.label}
            </NavLink>
          ))}
        </div>
        <Outlet />
      </main>
    </div>
  );
}
