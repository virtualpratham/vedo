import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { toast } from "sonner";
import { Plus, Trash, X, CalendarBlank, ArrowRight } from "@phosphor-icons/react";

const STATUS = {
  available: { label: "Available", cls: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  booked:    { label: "Booked",    cls: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  blocked:   { label: "Blocked",   cls: "bg-red-500/20 text-red-400 border-red-500/30" },
};

export default function SlotManager({ studioId, canEdit = false, compact = false, onBookSlot = null }) {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ date: today, start_time: "10:00", end_time: "13:00", status: "available", notes: "" });

  const { data: slots = [] } = useQuery({
    queryKey: ["slots", studioId],
    queryFn: async () => (await api.get(`/studios/${studioId}/slots`, { params: { from: today } })).data,
    enabled: !!studioId,
  });

  const add = useMutation({
    mutationFn: async () => api.post(`/studios/${studioId}/slots`, form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["slots", studioId] }); toast.success("Slot added"); setShowAdd(false); },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed"),
  });
  const patch = useMutation({
    mutationFn: async ({ slot_id, ...body }) => api.patch(`/studios/${studioId}/slots/${slot_id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["slots", studioId] }); toast.success("Updated"); },
  });
  const remove = useMutation({
    mutationFn: async (slot_id) => api.delete(`/studios/${studioId}/slots/${slot_id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["slots", studioId] }); toast.success("Removed"); },
  });

  const grouped = slots.reduce((acc, s) => { (acc[s.date] ||= []).push(s); return acc; }, {});
  const dates = Object.keys(grouped).sort();

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">Upcoming slots</div>
        {canEdit && (
          <button data-testid="add-slot-btn" onClick={() => setShowAdd(!showAdd)} className="text-xs bg-[#E11D48] hover:bg-[#F43F5E] px-3 py-1.5 rounded-md font-semibold flex items-center gap-1.5">
            {showAdd ? <X size={12} weight="bold" /> : <Plus size={12} weight="bold" />}
            {showAdd ? "Cancel" : "New slot"}
          </button>
        )}
      </div>

      {showAdd && canEdit && (
        <div className="border border-white/10 rounded-lg p-4 bg-[#0F0F14] mb-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Date</div>
              <input data-testid="slot-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded px-2 py-1.5 text-xs" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Start</div>
              <input data-testid="slot-start" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded px-2 py-1.5 text-xs" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">End</div>
              <input data-testid="slot-end" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded px-2 py-1.5 text-xs" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Status</div>
              <select data-testid="slot-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded px-2 py-1.5 text-xs">
                <option value="available">available</option>
                <option value="booked">booked</option>
                <option value="blocked">blocked</option>
              </select>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Notes</div>
              <input data-testid="slot-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="optional" className="w-full bg-[#05050A] border border-white/10 rounded px-2 py-1.5 text-xs" />
            </div>
          </div>
          <button data-testid="save-slot" disabled={add.isPending} onClick={() => add.mutate()} className="mt-3 bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 px-4 py-1.5 rounded text-xs font-semibold">
            {add.isPending ? "Adding…" : "Add slot"}
          </button>
        </div>
      )}

      {dates.length === 0 ? (
        <div className={`border border-dashed border-white/10 rounded-lg text-center text-zinc-500 text-sm ${compact ? "p-6" : "p-10"}`}>
          <CalendarBlank size={compact ? 24 : 32} weight="duotone" className="text-[#E11D48] mx-auto mb-2" />
          No upcoming slots.
          {canEdit && <div className="text-[11px] text-zinc-600 mt-1">Add availability so artists know when this studio is open.</div>}
        </div>
      ) : (
        <div className="space-y-4">
          {dates.map((d) => (
            <div key={d}>
              <div className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-2">{new Date(d + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</div>
              <div className="grid gap-2">
                {grouped[d].map((s) => (
                  <div key={s.slot_id} data-testid={`slot-${s.slot_id}`} className={`border rounded-md px-4 py-2.5 flex items-center gap-3 text-sm ${STATUS[s.status]?.cls || "border-white/10"}`}>
                    <div className="font-mono-jb text-xs">{s.start_time} – {s.end_time}</div>
                    <div className="text-[10px] font-bold uppercase tracking-widest opacity-80">{STATUS[s.status]?.label || s.status}</div>
                    {s.notes && <div className="text-xs text-zinc-400 truncate">· {s.notes}</div>}
                    {canEdit && (
                      <div className="ml-auto flex items-center gap-2">
                        <select value={s.status} onChange={(e) => patch.mutate({ slot_id: s.slot_id, status: e.target.value })} data-testid={`slot-status-${s.slot_id}`} className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[10px]">
                          <option value="available">available</option>
                          <option value="booked">booked</option>
                          <option value="blocked">blocked</option>
                        </select>
                        <button data-testid={`slot-del-${s.slot_id}`} onClick={() => window.confirm("Delete slot?") && remove.mutate(s.slot_id)} className="w-6 h-6 rounded hover:bg-red-500/20 flex items-center justify-center">
                          <Trash size={12} />
                        </button>
                      </div>
                    )}
                    {!canEdit && onBookSlot && s.status === "available" && (
                      <button data-testid={`book-slot-${s.slot_id}`} onClick={() => onBookSlot(s)} className="ml-auto bg-[#E11D48] hover:bg-[#F43F5E] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 active:scale-95">
                        Book <ArrowRight size={12} weight="bold" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
