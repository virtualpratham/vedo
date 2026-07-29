import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { Plus } from "@phosphor-icons/react";

export default function AdminStudios() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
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

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8 flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Locations</div>
          <h1 className="font-display font-black text-4xl tracking-tighter">Studios</h1>
        </div>
        <button data-testid="new-studio-btn" onClick={() => setShowForm(!showForm)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2">
          <Plus weight="bold" size={16} /> {showForm ? "Cancel" : "New studio"}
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

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {studios.map((s) => (
          <div key={s.studio_id} data-testid={`studio-${s.studio_id}`} className="border border-white/10 rounded-lg overflow-hidden bg-[#0F0F14]">
            {s.image_url && (
              <div className="aspect-video overflow-hidden">
                <img src={s.image_url} alt={s.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="p-5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#E11D48] mb-1">{s.location}</div>
              <div className="font-display font-bold text-xl mb-2">{s.name}</div>
              <p className="text-sm text-zinc-500">{s.description}</p>
            </div>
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
