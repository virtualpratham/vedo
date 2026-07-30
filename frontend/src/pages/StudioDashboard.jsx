import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, logout } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { STATUS_LABEL, STATUS_COLOR } from "../lib/status";
import { VinylRecord, SignOut, ArrowRight, Waveform, House, MapPin, WarningCircle, CalendarBlank } from "@phosphor-icons/react";
import SlotManager from "../components/SlotManager";
import ThemeToggle from "../components/ThemeToggle";

export default function StudioDashboard() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data });
  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });
  const myStudio = studios.find((s) => s.studio_id === user?.studio_id);

  const onLogout = async () => { await logout(); setUser(null); navigate("/"); };

  const active = projects.filter((p) => p.status !== "delivered");
  const done = projects.filter((p) => p.status === "delivered");

  return (
    <div className="min-h-screen bg-[#05050A] text-white flex">
      <aside className="hidden lg:flex flex-col w-64 border-r border-white/10 bg-[#0A0A10] p-6">
        <Link to="/" className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded bg-[#E11D48] flex items-center justify-center">
            <VinylRecord weight="fill" size={20} className="text-black" />
          </div>
          <span className="font-display font-black tracking-tight">VEDO<span className="text-[#E11D48]">.</span></span>
        </Link>
        <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#E11D48] mb-8">Studio console</div>
        <nav className="flex flex-col gap-1 text-sm">
          <a href="#projects" className="flex items-center gap-3 px-3 py-2 rounded-md bg-white/10 text-white">
            <Waveform size={18} weight="duotone" /> Projects
          </a>
          <a href="#slots" className="flex items-center gap-3 px-3 py-2 rounded-md text-zinc-400 hover:text-white hover:bg-white/5">
            <CalendarBlank size={18} weight="duotone" /> Slots
          </a>
        </nav>
        <div className="mt-auto pt-6 border-t border-white/10">
          <Link to="/" className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white mb-3">
            <House size={14} /> Public site
          </Link>
          <div className="flex items-center gap-3 mb-3">
            {user?.picture ? <img src={user.picture} alt="" className="w-9 h-9 rounded-full" /> : <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-sm font-bold">{user?.name?.[0]}</div>}
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user?.name}</div>
              <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Studio staff</div>
            </div>
          </div>
          <button data-testid="logout-btn" onClick={onLogout} className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white">
            <SignOut size={14} /> Sign out
          </button>
          <div className="mt-3"><ThemeToggle /></div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-6 lg:p-12">
        {!myStudio ? (
          <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-8 max-w-2xl">
            <WarningCircle size={28} weight="duotone" className="text-amber-400 mb-3" />
            <h2 className="font-display font-bold text-2xl mb-2">No studio assigned yet</h2>
            <p className="text-zinc-400">Ask the owner to assign your account to one of the 3 studios from <span className="font-mono-jb">/admin/staff</span>. Once assigned, you'll see every project that comes into that studio here.</p>
          </div>
        ) : (
          <>
            <header className="mb-10">
              <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3 flex items-center gap-2">
                <MapPin size={14} weight="fill" /> {myStudio.location}
              </div>
              <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">{myStudio.name}</h1>
              <p className="text-zinc-500 mt-2">You have {active.length} active project{active.length === 1 ? "" : "s"} in {myStudio.name}. Deliver them and hand them back to the artist.</p>
            </header>

            <ProjectSection title="Active" projects={active} navigate={navigate} />
            {done.length > 0 && <div className="mt-10"><ProjectSection title="Delivered" projects={done} navigate={navigate} /></div>}

            <section id="slots" className="mt-12 border-t border-white/10 pt-10">
              <div className="mb-6">
                <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-2 flex items-center gap-2">
                  <CalendarBlank size={14} weight="fill" /> Schedule
                </div>
                <h2 className="font-display font-bold text-2xl tracking-tight">{myStudio.name} slots</h2>
                <p className="text-zinc-500 text-sm mt-1">Post availability so artists know when the studio is open. Mark blocked hours to hide the studio from bookings.</p>
              </div>
              <SlotManager studioId={myStudio.studio_id} canEdit={true} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function ProjectSection({ title, projects, navigate }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display font-bold text-xl tracking-tight">{title}</h2>
        <span className="text-xs text-zinc-500 uppercase tracking-wider font-mono-jb">{projects.length}</span>
      </div>
      {projects.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-lg p-10 text-center text-sm text-zinc-500">Nothing here yet.</div>
      ) : (
        <div className="grid gap-3">
          {projects.map((p) => (
            <button key={p.project_id} data-testid={`assignment-${p.project_id}`} onClick={() => navigate(`/project/${p.project_id}`)} className="group border border-white/10 hover:border-[#E11D48]/50 rounded-lg p-5 bg-[#0F0F14] hover:bg-[#12121A] transition-all text-left flex items-center gap-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status]}`}><span className="w-1.5 h-1.5 rounded-full bg-current" />{STATUS_LABEL[p.status]}</span>
                  <span className="text-xs text-zinc-500 font-mono-jb">{p.service}</span>
                </div>
                <div className="font-display font-bold text-lg truncate">{p.title}</div>
                <div className="text-xs text-zinc-500 mt-1">{p.artist_name} · {p.genre || "—"}</div>
              </div>
              <ArrowRight size={18} className="text-zinc-600 group-hover:text-[#E11D48] group-hover:translate-x-1 transition-all" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
