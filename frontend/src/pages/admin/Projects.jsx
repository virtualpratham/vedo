import React, { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useNavigate } from "react-router-dom";
import { STATUS_LABEL, STATUS_COLOR, STATUS_ORDER } from "../../lib/status";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { toast } from "sonner";
import ConfirmDelete from "../../components/ConfirmDelete";

export default function AdminProjects() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [studio, setStudio] = useState("all");

  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data });
  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });
  const studioMap = Object.fromEntries(studios.map((s) => [s.studio_id, s]));

  const removeProject = useMutation({
    mutationFn: async (project_id) => api.delete(`/projects/${project_id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["projects"] }); qc.invalidateQueries({ queryKey: ["stats"] }); toast.success("Project removed"); },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to delete"),
  });

  const counts = useMemo(() => {
    const c = { all: projects.length };
    for (const s of studios) c[s.studio_id] = 0;
    for (const p of projects) if (c[p.studio_id] != null) c[p.studio_id] += 1;
    return c;
  }, [projects, studios]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (studio !== "all" && p.studio_id !== studio) return false;
      if (q && !`${p.title} ${p.artist_name} ${p.artist_email} ${p.genre}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [projects, q, status, studio]);

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8">
        <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">All projects</div>
        <h1 className="font-display font-black text-4xl tracking-tighter">Projects</h1>
      </header>

      {/* Studio quick-tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <StudioChip active={studio === "all"} onClick={() => setStudio("all")} label="All" count={counts.all} testid="studio-tab-all" />
        {studios.map((s) => (
          <StudioChip
            key={s.studio_id}
            active={studio === s.studio_id}
            onClick={() => setStudio(s.studio_id)}
            label={s.name}
            sub={s.location}
            count={counts[s.studio_id] || 0}
            testid={`studio-tab-${s.studio_id}`}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[240px]">
          <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input data-testid="proj-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, artist, email…" className="w-full bg-[#0F0F14] border border-white/10 rounded-md pl-9 pr-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
        </div>
        <select data-testid="proj-status-filter" value={status} onChange={(e) => setStatus(e.target.value)} className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2.5 text-sm">
          <option value="all">All statuses</option>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      <div className="border border-white/10 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs font-bold uppercase tracking-widest text-zinc-500">
            <tr>
              <th className="text-left px-5 py-3">Project</th>
              <th className="text-left px-5 py-3">Artist</th>
              <th className="text-left px-5 py-3">Applied</th>
              <th className="text-left px-5 py-3">Studio</th>
              <th className="text-left px-5 py-3">Service</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-right px-5 py-3">Quote</th>
              <th className="text-right px-5 py-3">Paid</th>
              <th className="text-right px-5 py-3 w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.project_id} onClick={() => navigate(`/project/${p.project_id}`)} data-testid={`proj-row-${p.project_id}`} className="border-t border-white/5 hover:bg-white/5 cursor-pointer">
                <td className="px-5 py-3 font-semibold">{p.title}</td>
                <td className="px-5 py-3 text-zinc-400">
                  {p.artist_name}
                  <div className="text-[10px] text-zinc-600">{p.artist_email}</div>
                  {p.artist_phone && <div className="text-[10px] text-zinc-500 font-mono-jb">{p.artist_phone}</div>}
                </td>
                <td className="px-5 py-3 text-zinc-500 text-xs font-mono-jb whitespace-nowrap">
                  {p.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                </td>
                <td className="px-5 py-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded bg-[#E11D48]/10 text-[#F43F5E]">
                    {studioMap[p.studio_id]?.location || p.studio_id}
                  </span>
                </td>
                <td className="px-5 py-3 text-zinc-400 font-mono-jb text-xs">{p.service}</td>
                <td className="px-5 py-3">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status] || "bg-white/10"}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current" /> {STATUS_LABEL[p.status] || p.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right font-mono-jb">₹{((p.quoted_amount_paise || 0) / 100).toLocaleString()}</td>
                <td className="px-5 py-3 text-right font-mono-jb text-emerald-400">₹{((p.paid_paise || 0) / 100).toLocaleString()}</td>
                <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <ConfirmDelete testId={`del-proj-${p.project_id}`} size="xs" onConfirm={() => removeProject.mutate(p.project_id)} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-12 text-center text-zinc-500 text-sm">No projects match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StudioChip({ active, onClick, label, sub, count, testid }) {
  return (
    <button data-testid={testid} onClick={onClick} className={`px-4 py-2.5 rounded-lg border text-left transition-all ${active ? "border-[#E11D48] bg-[#E11D48]/10" : "border-white/10 bg-[#0F0F14] hover:border-white/30"}`}>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <span className={`text-[10px] font-mono-jb px-1.5 py-0.5 rounded ${active ? "bg-[#E11D48] text-white" : "bg-white/10 text-zinc-400"}`}>{count}</span>
      </div>
      {sub && <div className="text-[10px] text-zinc-500 uppercase tracking-widest mt-0.5">{sub}</div>}
    </button>
  );
}
