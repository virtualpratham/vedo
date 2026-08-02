import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { Plus, X, CaretDown, CaretUp, PencilSimple, CurrencyInr, MusicNotes } from "@phosphor-icons/react";
import SlotManager from "../../components/SlotManager";
import ConfirmDelete from "../../components/ConfirmDelete";
import { STYLE_GROUPS } from "../../lib/styles";

const SERVICE_CATALOG = [
  { id: "recording", label: "Recording" },
  { id: "mix-master", label: "Mixing + Mastering" },
  { id: "music", label: "Music" },
  { id: "bundle-full", label: "Full Bundle (Rec + Mix+Master + Music)" },
  { id: "lyrics", label: "Lyrics" },
  { id: "composition", label: "Composition" },
  { id: "film-production", label: "Film Production" },
  { id: "music-video", label: "Music Videos" },
  { id: "podcast", label: "Podcast" },
];

export default function AdminStudios() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [rateExpanded, setRateExpanded] = useState({});
  const [styleExpanded, setStyleExpanded] = useState({});
  const [editing, setEditing] = useState(null); // studio_id being edited
  const [form, setForm] = useState({ name: "", location: "", description: "", image_url: "", md_name: "", md_phone: "" });
  const [editForm, setEditForm] = useState({ name: "", location: "", description: "", image_url: "", md_name: "", md_phone: "" });

  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });

  const create = useMutation({
    mutationFn: async () => api.post("/studios", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["studios"] });
      toast.success("Studio added");
      setShowForm(false); setForm({ name: "", location: "", description: "", image_url: "", md_name: "", md_phone: "" });
    },
    onError: () => toast.error("Failed to add studio"),
  });

  const update = useMutation({
    mutationFn: async ({ studio_id, ...body }) => api.patch(`/studios/${studio_id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["studios"] }); toast.success("Studio updated"); setEditing(null); },
    onError: () => toast.error("Failed to update"),
  });

  const remove = useMutation({
    mutationFn: async (studio_id) => api.delete(`/studios/${studio_id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["studios"] }); toast.success("Studio removed"); },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to delete"),
  });

  const toggle = (id) => setExpanded((e) => ({ ...e, [id]: !e[id] }));
  const toggleRates = (id) => setRateExpanded((e) => ({ ...e, [id]: !e[id] }));
  const toggleStyles = (id) => setStyleExpanded((e) => ({ ...e, [id]: !e[id] }));
  const startEdit = (s) => { setEditing(s.studio_id); setEditForm({ name: s.name, location: s.location, description: s.description || "", image_url: s.image_url || "" }); };

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8 flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Locations</div>
          <h1 className="font-display font-black text-4xl tracking-tighter">Studios</h1>
          <p className="text-zinc-500 mt-2 max-w-2xl">Manage locations, per-studio session slots and the rate you charge for each service.</p>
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
            <Field label="MD name"><input data-testid="studio-md-name" value={form.md_name} onChange={(e) => setForm({ ...form, md_name: e.target.value })} placeholder="Banti Raja" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none" /></Field>
            <Field label="MD phone"><input data-testid="studio-md-phone" value={form.md_phone} onChange={(e) => setForm({ ...form, md_phone: e.target.value })} placeholder="+91 9569199592" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 focus:border-[#E11D48] focus:outline-none font-mono-jb" /></Field>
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
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button data-testid={`edit-studio-${s.studio_id}`} onClick={() => startEdit(s)} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded flex items-center gap-1.5 whitespace-nowrap">
                  <PencilSimple size={12} weight="bold" /> Edit
                </button>
                <button data-testid={`toggle-rates-${s.studio_id}`} onClick={() => toggleRates(s.studio_id)} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded flex items-center gap-1.5 whitespace-nowrap">
                  <CurrencyInr size={12} weight="bold" /> {rateExpanded[s.studio_id] ? "Hide rates" : "Rates"}
                </button>
                <button data-testid={`toggle-styles-${s.studio_id}`} onClick={() => toggleStyles(s.studio_id)} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded flex items-center gap-1.5 whitespace-nowrap">
                  <MusicNotes size={12} weight="bold" /> {styleExpanded[s.studio_id] ? "Hide styles" : "Style rates"}
                </button>
                <ConfirmDelete testId={`del-studio-${s.studio_id}`} onConfirm={() => remove.mutate(s.studio_id)} />
                <button data-testid={`toggle-slots-${s.studio_id}`} onClick={() => toggle(s.studio_id)} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded flex items-center gap-1.5 whitespace-nowrap">
                  {expanded[s.studio_id] ? <CaretUp size={12} /> : <CaretDown size={12} />}
                  {expanded[s.studio_id] ? "Hide slots" : "Manage slots"}
                </button>
              </div>
            </div>
            {editing === s.studio_id && (
              <div className="border-t border-white/10 p-5 bg-[#05050A]">
                <div className="text-xs font-bold uppercase tracking-widest text-[#E11D48] mb-3">Edit studio</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input data-testid={`edit-name-${s.studio_id}`} value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Name" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
                  <input data-testid={`edit-location-${s.studio_id}`} value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} placeholder="Location" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
                  <input data-testid={`edit-image-${s.studio_id}`} value={editForm.image_url} onChange={(e) => setEditForm({ ...editForm, image_url: e.target.value })} placeholder="Image URL" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
                  <input data-testid={`edit-desc-${s.studio_id}`} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
                  <input data-testid={`edit-md-name-${s.studio_id}`} value={editForm.md_name} onChange={(e) => setEditForm({ ...editForm, md_name: e.target.value })} placeholder="MD name" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
                  <input data-testid={`edit-md-phone-${s.studio_id}`} value={editForm.md_phone} onChange={(e) => setEditForm({ ...editForm, md_phone: e.target.value })} placeholder="MD phone" className="bg-[#0F0F14] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none font-mono-jb" />
                </div>
                <div className="flex gap-2 mt-3">
                  <button data-testid={`save-edit-${s.studio_id}`} onClick={() => update.mutate({ studio_id: s.studio_id, ...editForm })} className="bg-[#E11D48] hover:bg-[#F43F5E] px-4 py-1.5 rounded text-xs font-semibold">Save</button>
                  <button onClick={() => setEditing(null)} className="text-zinc-500 hover:text-white px-3 py-1.5 text-xs">Cancel</button>
                </div>
              </div>
            )}
            {rateExpanded[s.studio_id] && (
              <RateEditor studio={s} onSave={(rates) => update.mutate({ studio_id: s.studio_id, service_rates: rates })} saving={update.isPending} />
            )}
            {styleExpanded[s.studio_id] && (
              <StyleRateEditor studio={s} onSave={(rates) => update.mutate({ studio_id: s.studio_id, style_rates: rates })} saving={update.isPending} />
            )}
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

function RateEditor({ studio, onSave, saving }) {
  const initial = SERVICE_CATALOG.reduce((acc, s) => {
    acc[s.id] = studio?.service_rates?.[s.id] ?? 0;
    return acc;
  }, {});
  const [rates, setRates] = useState(initial);
  const dirty = SERVICE_CATALOG.some((s) => Number(rates[s.id]) !== Number(initial[s.id]));

  return (
    <div className="border-t border-white/10 p-5 bg-[#05050A]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#E11D48] mb-1">Service rates for {studio.name}</div>
          <p className="text-xs text-zinc-500">These are the prices that show up on the public studio page and in the application form when this studio is selected.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {SERVICE_CATALOG.map((s) => (
          <div key={s.id} className="border border-white/10 rounded-md bg-[#0F0F14] p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">{s.label}</div>
            <div className="flex items-center gap-1">
              <span className="font-mono-jb text-zinc-500 text-sm">₹</span>
              <input
                data-testid={`rate-${studio.studio_id}-${s.id}`}
                type="number"
                min={0}
                step={500}
                value={rates[s.id]}
                onChange={(e) => setRates({ ...rates, [s.id]: e.target.value === "" ? "" : Number(e.target.value) })}
                className="w-full bg-transparent border-0 focus:ring-0 focus:outline-none font-mono-jb text-white text-lg"
              />
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-4">
        <button
          data-testid={`save-rates-${studio.studio_id}`}
          disabled={!dirty || saving}
          onClick={() => onSave(SERVICE_CATALOG.reduce((acc, s) => { acc[s.id] = Number(rates[s.id]) || 0; return acc; }, {}))}
          className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2 rounded text-xs font-semibold disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save rates"}
        </button>
        {dirty && <button onClick={() => setRates(initial)} className="text-zinc-500 hover:text-white px-3 py-2 text-xs">Reset</button>}
      </div>
    </div>
  );
}

function StyleRateEditor({ studio, onSave, saving }) {
  const initial = STYLE_GROUPS.reduce((acc, g) => {
    g.styles.forEach((s) => { acc[s] = studio?.style_rates?.[s] ?? 0; });
    return acc;
  }, {});
  const [rates, setRates] = useState(initial);
  const dirty = Object.keys(initial).some((k) => Number(rates[k]) !== Number(initial[k]));

  return (
    <div className="border-t border-white/10 p-5 bg-[#05050A]">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#E11D48] mb-1">Style rates for {studio.name}</div>
          <p className="text-xs text-zinc-500">These prices override the plain service rate when an artist picks Recording, Mixing+Mastering, Music or Full Bundle with a style.</p>
        </div>
      </div>
      <div className="space-y-5">
        {STYLE_GROUPS.map((g) => (
          <div key={g.group}>
            <div className="text-[10px] font-bold tracking-[0.3em] uppercase text-zinc-400 mb-2">{g.group}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {g.styles.map((s) => (
                <div key={s} className="border border-white/10 rounded-md bg-[#0F0F14] p-3">
                  <div className="text-[10px] font-medium text-zinc-400 mb-1 truncate" title={s}>{s}</div>
                  <div className="flex items-center gap-1">
                    <span className="font-mono-jb text-zinc-500 text-sm">₹</span>
                    <input
                      data-testid={`style-rate-${studio.studio_id}-${s.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}
                      type="number"
                      min={0}
                      step={500}
                      value={rates[s]}
                      onChange={(e) => setRates({ ...rates, [s]: e.target.value === "" ? "" : Number(e.target.value) })}
                      className="w-full bg-transparent border-0 focus:ring-0 focus:outline-none font-mono-jb text-white text-base"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-5">
        <button
          data-testid={`save-style-rates-${studio.studio_id}`}
          disabled={!dirty || saving}
          onClick={() => {
            const payload = {};
            Object.keys(initial).forEach((k) => { payload[k] = Number(rates[k]) || 0; });
            onSave(payload);
          }}
          className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2 rounded text-xs font-semibold disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save style rates"}
        </button>
        {dirty && <button onClick={() => setRates(initial)} className="text-zinc-500 hover:text-white px-3 py-2 text-xs">Reset</button>}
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
