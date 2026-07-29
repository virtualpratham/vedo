import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { CheckCircle, Trash, EnvelopeSimple, Phone } from "@phosphor-icons/react";

export default function AdminProspects() {
  const qc = useQueryClient();
  const { data: prospects = [] } = useQuery({ queryKey: ["prospects"], queryFn: async () => (await api.get("/prospects")).data });

  const patch = useMutation({
    mutationFn: async ({ prospect_id, ...body }) => api.patch(`/prospects/${prospect_id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["prospects"] }); toast.success("Updated"); },
  });
  const remove = useMutation({
    mutationFn: async (id) => api.delete(`/prospects/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["prospects"] }); toast.success("Removed"); },
  });

  const newLeads = prospects.filter((p) => !p.contacted);
  const contacted = prospects.filter((p) => p.contacted);

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8">
        <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Inbox</div>
        <h1 className="font-display font-black text-4xl tracking-tighter">Prospects</h1>
        <p className="text-zinc-500 mt-2 max-w-2xl">Visitors who filled the "Get in touch" form on your landing page. Follow up before they lose momentum.</p>
      </header>

      <div className="grid grid-cols-2 gap-px bg-white/10 mb-8 border border-white/10 rounded-lg overflow-hidden">
        <div className="bg-[#E11D48]/10 p-6">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-2">New leads</div>
          <div className="font-display font-black text-3xl">{newLeads.length}</div>
        </div>
        <div className="bg-[#0F0F14] p-6">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-2">Contacted</div>
          <div className="font-display font-black text-3xl">{contacted.length}</div>
        </div>
      </div>

      <ProspectList title={`New (${newLeads.length})`} items={newLeads} onMark={(id) => patch.mutate({ prospect_id: id, contacted: true })} onRemove={(id) => window.confirm("Remove?") && remove.mutate(id)} />
      {contacted.length > 0 && (
        <div className="mt-10 opacity-70">
          <ProspectList title={`Contacted (${contacted.length})`} items={contacted} onMark={(id) => patch.mutate({ prospect_id: id, contacted: false })} onRemove={(id) => window.confirm("Remove?") && remove.mutate(id)} markLabel="Reopen" />
        </div>
      )}
    </div>
  );
}

function ProspectList({ title, items, onMark, onRemove, markLabel = "Mark contacted" }) {
  return (
    <section>
      <h2 className="font-display font-bold text-xl tracking-tight mb-4">{title}</h2>
      {items.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-lg p-10 text-center text-sm text-zinc-500">Nothing here.</div>
      ) : (
        <div className="grid gap-3">
          {items.map((p) => (
            <div key={p.prospect_id} data-testid={`prospect-${p.prospect_id}`} className="border border-white/10 rounded-lg p-5 bg-[#0F0F14]">
              <div className="flex items-start gap-4 flex-wrap">
                <div className="flex-1 min-w-[240px]">
                  <div className="font-display font-bold text-lg">{p.name}</div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-zinc-400">
                    <a href={`mailto:${p.email}`} className="flex items-center gap-1 hover:text-[#E11D48]"><EnvelopeSimple size={12} /> {p.email}</a>
                    {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-1 hover:text-[#E11D48]"><Phone size={12} /> {p.phone}</a>}
                    <span className="text-zinc-600">{new Date(p.created_at).toLocaleString()}</span>
                  </div>
                  {p.message && <p className="text-sm text-zinc-300 mt-3 whitespace-pre-wrap">{p.message}</p>}
                </div>
                <div className="flex gap-2">
                  <button data-testid={`mark-${p.prospect_id}`} onClick={() => onMark(p.prospect_id)} className="text-xs bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded flex items-center gap-1.5">
                    <CheckCircle size={12} weight="bold" /> {markLabel}
                  </button>
                  <button data-testid={`del-${p.prospect_id}`} onClick={() => onRemove(p.prospect_id)} className="text-xs bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 px-3 py-1.5 rounded flex items-center gap-1.5">
                    <Trash size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
