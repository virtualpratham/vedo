import React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import DashboardShell from "./DashboardShell";
import { Plus, ArrowRight, CurrencyInr, Waveform, Users, MicrophoneStage, ChartLineUp } from "@phosphor-icons/react";
import { STATUS_LABEL, STATUS_COLOR } from "../lib/status";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data,
  });
  const { data: stats } = useQuery({
    queryKey: ["stats"], enabled: user?.role === "owner",
    queryFn: async () => (await api.get("/stats/owner")).data,
  });

  return (
    <DashboardShell active="home">
      <div className="p-6 lg:p-12">
        <header className="mb-10 flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Welcome back</div>
            <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">{user?.name?.split(" ")[0]}.</h1>
          </div>
          {user?.role === "artist" && (
            <button data-testid="new-project-btn" onClick={() => navigate("/apply")} className="bg-[#E11D48] hover:bg-[#F43F5E] px-6 py-3 rounded-md font-semibold flex items-center gap-2 transition-all active:scale-95">
              <Plus weight="bold" size={18} /> New project
            </button>
          )}
        </header>

        {user?.role === "owner" && stats && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-white/10 mb-10 border border-white/10 rounded-lg overflow-hidden">
            <Stat icon={ChartLineUp} label="Total projects" value={stats.total_projects} />
            <Stat icon={Waveform} label="Active" value={stats.active_projects} />
            <Stat icon={MicrophoneStage} label="Delivered" value={stats.delivered_projects} />
            <Stat icon={Users} label="Artists" value={stats.total_artists} />
            <Stat icon={CurrencyInr} label="Revenue" value={`₹${(stats.revenue_inr || 0).toLocaleString()}`} />
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display font-bold text-2xl tracking-tight">
              {user?.role === "artist" ? "My projects" : user?.role === "staff" ? "Assigned projects" : "All projects"}
            </h2>
            <div className="text-xs text-zinc-500 uppercase tracking-wider font-mono-jb">{projects.length} total</div>
          </div>

          {projects.length === 0 ? (
            <div className="border border-dashed border-white/10 rounded-lg p-16 text-center">
              <MicrophoneStage size={48} weight="duotone" className="text-[#E11D48] mx-auto mb-4" />
              <p className="text-zinc-400 mb-6">No projects yet.</p>
              {user?.role === "artist" && (
                <button onClick={() => navigate("/apply")} data-testid="empty-apply-btn" className="bg-[#E11D48] hover:bg-[#F43F5E] px-6 py-3 rounded-md font-semibold">Start your first project</button>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {projects.map((p) => (
                <button key={p.project_id} data-testid={`project-row-${p.project_id}`} onClick={() => navigate(`/project/${p.project_id}`)} className="group border border-white/10 hover:border-[#E11D48]/50 rounded-lg p-5 bg-[#0F0F14] hover:bg-[#12121A] transition-all text-left flex items-center gap-6">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status] || "bg-white/10 text-zinc-300"}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current" /> {STATUS_LABEL[p.status] || p.status}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono-jb">{p.service}</span>
                    </div>
                    <div className="font-display font-bold text-lg truncate">{p.title}</div>
                    <div className="text-xs text-zinc-500 mt-1">{p.artist_name} · {p.genre || "—"}</div>
                  </div>
                  <div className="hidden md:block text-right">
                    <div className="font-mono-jb text-sm">₹{((p.quoted_amount_paise || 0) / 100).toLocaleString()}</div>
                    <div className="text-xs text-zinc-500">paid ₹{((p.paid_paise || 0) / 100).toLocaleString()}</div>
                  </div>
                  <ArrowRight size={18} className="text-zinc-600 group-hover:text-[#E11D48] group-hover:translate-x-1 transition-all" />
                </button>
              ))}
            </div>
          )}
        </section>

        {user?.role === "owner" && <OwnerTools />}
      </div>
    </DashboardShell>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="bg-[#0F0F14] p-6">
      <Icon size={20} className="text-[#E11D48] mb-3" />
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">{label}</div>
      <div className="font-display font-black text-2xl">{value}</div>
    </div>
  );
}

function OwnerTools() {
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: async () => (await api.get("/users")).data });
  const setRole = async (uid, role) => { await api.patch(`/users/${uid}/role`, { role }); window.location.reload(); };
  return (
    <section className="mt-12">
      <h2 className="font-display font-bold text-2xl tracking-tight mb-6">Team & Users</h2>
      <div className="border border-white/10 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs font-bold uppercase tracking-widest text-zinc-500">
            <tr><th className="text-left px-5 py-3">Name</th><th className="text-left px-5 py-3">Email</th><th className="text-left px-5 py-3">Role</th><th className="text-right px-5 py-3">Action</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id} className="border-t border-white/5">
                <td className="px-5 py-3">{u.name}</td>
                <td className="px-5 py-3 text-zinc-400">{u.email}</td>
                <td className="px-5 py-3"><span className="text-xs font-bold uppercase tracking-widest px-2 py-1 rounded bg-white/10">{u.role}</span></td>
                <td className="px-5 py-3 text-right">
                  <select data-testid={`role-select-${u.user_id}`} defaultValue={u.role} onChange={(e) => setRole(u.user_id, e.target.value)} className="bg-[#0F0F14] border border-white/10 rounded px-2 py-1 text-xs">
                    <option value="artist">artist</option>
                    <option value="staff">staff</option>
                    <option value="owner">owner</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
