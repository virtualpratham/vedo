import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useNavigate } from "react-router-dom";
import { ChartLineUp, Waveform, MicrophoneStage, Users, CurrencyInr, ArrowRight } from "@phosphor-icons/react";
import { STATUS_LABEL, STATUS_COLOR } from "../../lib/status";

export default function AdminOverview() {
  const navigate = useNavigate();
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: async () => (await api.get("/stats/owner")).data });
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data });
  const recent = projects.slice(0, 6);

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-10">
        <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Command center</div>
        <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">Overview</h1>
      </header>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-white/10 mb-12 border border-white/10 rounded-lg overflow-hidden">
          <Stat icon={ChartLineUp} label="Total projects" value={stats.total_projects} />
          <Stat icon={Waveform} label="Active" value={stats.active_projects} />
          <Stat icon={MicrophoneStage} label="Delivered" value={stats.delivered_projects} />
          <Stat icon={Users} label="Artists" value={stats.total_artists} />
          <Stat icon={CurrencyInr} label="Revenue" value={`₹${(stats.revenue_inr || 0).toLocaleString()}`} highlight />
        </div>
      )}

      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display font-bold text-2xl tracking-tight">Recent activity</h2>
          <button onClick={() => navigate("/admin/projects")} className="text-xs text-[#E11D48] hover:text-[#F43F5E] uppercase tracking-widest font-bold">See all →</button>
        </div>
        <div className="grid gap-3">
          {recent.length === 0 && <div className="text-zinc-500 text-sm border border-dashed border-white/10 rounded-lg p-10 text-center">No projects yet.</div>}
          {recent.map((p) => (
            <button key={p.project_id} onClick={() => navigate(`/project/${p.project_id}`)} data-testid={`recent-${p.project_id}`} className="group border border-white/10 hover:border-[#E11D48]/50 rounded-lg p-5 bg-[#0F0F14] hover:bg-[#12121A] transition-all text-left flex items-center gap-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status] || "bg-white/10"}`}>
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
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, highlight }) {
  return (
    <div className={`p-6 ${highlight ? "bg-[#E11D48]/10" : "bg-[#0F0F14]"}`}>
      <Icon size={20} className={`${highlight ? "text-white" : "text-[#E11D48]"} mb-3`} weight="duotone" />
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">{label}</div>
      <div className="font-display font-black text-2xl">{value}</div>
    </div>
  );
}
