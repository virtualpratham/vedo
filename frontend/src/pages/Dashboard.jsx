import React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import DashboardShell from "./DashboardShell";
import { Plus, ArrowRight, MicrophoneStage } from "@phosphor-icons/react";
import { STATUS_LABEL, STATUS_COLOR } from "../lib/status";

// Artist-only dashboard. Owner is routed to /admin, staff to /studio.
export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data,
  });

  return (
    <DashboardShell active="home">
      <div className="p-6 lg:p-12">
        <header className="mb-10 flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Welcome back</div>
            <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">{user?.name?.split(" ")[0]}.</h1>
            <p className="text-zinc-500 mt-2">Your projects, payments, and previews — all in one place.</p>
          </div>
          <button data-testid="new-project-btn" onClick={() => navigate("/apply")} className="bg-[#E11D48] hover:bg-[#F43F5E] px-6 py-3 rounded-md font-semibold flex items-center gap-2 transition-all active:scale-95">
            <Plus weight="bold" size={18} /> New project
          </button>
        </header>

        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display font-bold text-2xl tracking-tight">My projects</h2>
            <div className="text-xs text-zinc-500 uppercase tracking-wider font-mono-jb">{projects.length} total</div>
          </div>

          {projects.length === 0 ? (
            <div className="border border-dashed border-white/10 rounded-lg p-16 text-center">
              <MicrophoneStage size={48} weight="duotone" className="text-[#E11D48] mx-auto mb-4" />
              <p className="text-zinc-400 mb-6">No projects yet.</p>
              <button onClick={() => navigate("/apply")} data-testid="empty-apply-btn" className="bg-[#E11D48] hover:bg-[#F43F5E] px-6 py-3 rounded-md font-semibold">Start your first project</button>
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
                    <div className="text-xs text-zinc-500 mt-1">{p.genre || "—"}</div>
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
      </div>
    </DashboardShell>
  );
}
