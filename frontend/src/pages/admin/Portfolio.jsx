import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { Plus, Trash, MusicNotes, X } from "@phosphor-icons/react";
import ConfirmDelete from "../../components/ConfirmDelete";

export default function AdminPortfolio() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ artist_name: "", genre: "", year: "", image_url: "" });

  const { data: works = [] } = useQuery({
    queryKey: ["portfolio"], queryFn: async () => (await api.get("/portfolio")).data,
  });

  const add = useMutation({
    mutationFn: async () => api.post("/portfolio", {
      artist_name: form.artist_name.trim(),
      genre: form.genre.trim(),
      year: form.year ? Number(form.year) : null,
      image_url: form.image_url.trim() || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      qc.invalidateQueries({ queryKey: ["portfolio-public"] });
      toast.success("Work added");
      setShowAdd(false);
      setForm({ artist_name: "", genre: "", year: "", image_url: "" });
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed"),
  });

  const remove = useMutation({
    mutationFn: async (item_id) => api.delete(`/portfolio/${item_id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      qc.invalidateQueries({ queryKey: ["portfolio-public"] });
      toast.success("Removed");
    },
  });

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8 flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Portfolio</div>
          <h1 className="font-display font-black text-4xl tracking-tighter">Work</h1>
          <p className="text-zinc-500 mt-2 max-w-2xl">Artists & releases shown in the public "Work" section on your landing page.</p>
        </div>
        <button data-testid="add-work-btn" onClick={() => setShowAdd(!showAdd)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95">
          {showAdd ? <X weight="bold" size={16} /> : <Plus weight="bold" size={16} />}
          {showAdd ? "Cancel" : "Add work"}
        </button>
      </header>

      {showAdd && (
        <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14] mb-8 max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48] mb-4">New portfolio item</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Artist / Release name">
              <input data-testid="work-name" value={form.artist_name} onChange={(e) => setForm({ ...form, artist_name: e.target.value })} placeholder="e.g. Divine — Chal Bombay" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Genre">
              <input data-testid="work-genre" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} placeholder="Hip-Hop, Indie, Pop…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Year (optional)">
              <input data-testid="work-year" type="number" min="1990" max="2100" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="2025" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Cover image URL (optional)">
              <input data-testid="work-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
          </div>
          <div className="flex gap-3 mt-4">
            <button data-testid="save-work" disabled={!form.artist_name || !form.genre || add.isPending} onClick={() => add.mutate()} className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 px-6 py-2.5 rounded-md text-sm font-semibold">
              {add.isPending ? "Saving…" : "Save"}
            </button>
            <button onClick={() => setShowAdd(false)} className="text-zinc-500 hover:text-white px-4 py-2.5 text-sm">Cancel</button>
          </div>
        </div>
      )}

      {works.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-lg p-16 text-center">
          <MusicNotes size={44} weight="duotone" className="text-[#E11D48] mx-auto mb-4" />
          <p className="text-zinc-500 text-sm mb-2">No portfolio items yet.</p>
          <p className="text-zinc-600 text-xs">Add artists and releases here to showcase them on the landing page's Work section.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {works.map((w) => (
            <div key={w.item_id} data-testid={`portfolio-${w.item_id}`} className="border border-white/10 rounded-lg overflow-hidden bg-[#0F0F14] group relative">
              {w.image_url ? (
                <div className="aspect-square overflow-hidden">
                  <img src={w.image_url} alt={w.artist_name} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="aspect-square flex items-center justify-center bg-gradient-to-br from-[#0F0F14] to-[#1A0510]">
                  <MusicNotes size={40} weight="duotone" className="text-[#E11D48]/40" />
                </div>
              )}
              <div className="p-4">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#E11D48] truncate">{w.genre}</div>
                  {w.year && <div className="text-[10px] font-mono-jb text-zinc-500">{w.year}</div>}
                </div>
                <div className="font-display font-bold text-base leading-tight truncate">{w.artist_name}</div>
              </div>
              <button data-testid={`delete-${w.item_id}`} onClick={(e) => { e.stopPropagation(); remove.mutate(w.item_id); }} className="absolute top-2 right-2 w-8 h-8 rounded bg-black/60 hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center" title="Delete">
                <Trash size={14} weight="bold" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-2">{label}</div>
      {children}
    </div>
  );
}
