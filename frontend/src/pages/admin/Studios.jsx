import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { Plus, X, CaretDown, CaretUp } from "@phosphor-icons/react";
import SlotManager from "../../components/SlotManager";

export default function AdminStudios() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [form, setForm] = useState({ name: "", location: "", description: "", image_url: "" });

  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });

  const create = useMutation({
    mutationFn: async () => api.post("/studios", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["studios"] });
      toast.success("Studio added");
      setShowForm(false); setForm({ name: "", location: "", description: "", image_url: "" });
    },
    onError: () => toast.error("Failed to add studio"),
  });

  const toggle = (id) => setExpanded((e) => ({ ...e, [id]: !e[id] }));

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8 flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Locations</div>
          <h1 className="font-display font-black text-4xl tracking-tighter">Studios</h1>
          <p className="text-zinc-500 mt-2 max-w-2xl">Manage locations and per-studio session slots.</p>
        </div>
        <button data-testid="new-studio-btn" onClick={() => setShowForm(!showForm)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95">
          {showForm ? <X weight="bold" size={16} /> : <Plus weight="bold" size={16} />}
          {showForm ? "Cancel" : "New studio"}
        </button>
      </header>

      {showForm && (
        <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14] mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Name"><input data-testid="studio-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none" /></Field>
            <Field label="Location"><input data-testid="studio-location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none" /></Field>
            <Field label="Image URL"><input data-testid="studio-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none" /></Field>
            <Field label="Description"><input data-testid="studio-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none" /></Field>
          </div>
          <button data-testid="save-studio" onClick={() => create.mutate()} disabled={!form.name || !form.location || create.isPending} className="mt-4 bg-[#E11D48] hover:bg-[#F43F5E] px-6 py-2.5 rounded-md text-sm font-semibold disabled:opacity-50">
            {create.isPending ? "Saving…" : "Save studio"}
          </button>
        </div>
      )}

      <div className="space-y-4">
        {studios.map((s) => (
          <div key={s.studio_id} data-testid={`studio-${s.studio_id}`} className="border border-white/10 rounded-lg overflow-hidden bg-[#0F0F14]">
            <div className="flex gap-6 p-5 items-center">
              {s.image_url && (
                <img src={s.image_url} alt="" className="w-24 h-24 object-cover rounded-md hidden sm:block" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#E11D48] mb-1">{s.location}</div>
                <div className="font-display font-bold text-xl">{s.name}</div>
                <p className="text-sm text-zinc-500 truncate">{s.description}</p>
              </div>
              <button data-testid={`toggle-slots-${s.studio_id}`} onClick={() => toggle(s.studio_id)} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded flex items-center gap-1.5 whitespace-nowrap">
                {expanded[s.studio_id] ? <CaretUp size={12} /> : <CaretDown size={12} />}
                {expanded[s.studio_id] ? "Hide slots" : "Manage slots"}
              </button>
            </div>
            {expanded[s.studio_id] && (
              <div className="border-t border-white/10 p-5 bg-[#05050A]">
                <SlotManager studioId={s.studio_id} canEdit={true} />
              </div>
            )}
          </div>
        ))}
      </div>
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
