import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { Plus, MusicNotes, X, PencilSimple, LinkSimple, YoutubeLogo, SpotifyLogo, InstagramLogo, ArrowSquareOut, Trash, DotsSix, CaretUp, CaretDown, FloppyDisk } from "@phosphor-icons/react";
import ConfirmDelete from "../../components/ConfirmDelete";

// Guess a platform icon from a URL so links look nice inline
export function linkPlatform(url = "") {
  const u = url.toLowerCase();
  if (u.includes("youtu")) return { name: "YouTube", Icon: YoutubeLogo, color: "text-red-500" };
  if (u.includes("spotify")) return { name: "Spotify", Icon: SpotifyLogo, color: "text-emerald-400" };
  if (u.includes("instagram")) return { name: "Instagram", Icon: InstagramLogo, color: "text-pink-400" };
  return { name: "Link", Icon: LinkSimple, color: "text-zinc-300" };
}

export default function AdminPortfolio() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [localOrder, setLocalOrder] = useState([]);
  const [form, setForm] = useState({ artist_name: "", genre: "", year: "", image_url: "" });

  const { data: works = [] } = useQuery({
    queryKey: ["portfolio"], queryFn: async () => (await api.get("/portfolio")).data,
  });

  // Keep local order in sync when server data comes in or reorder mode toggles on
  useEffect(() => {
    if (!reorderMode) setLocalOrder(works.map((w) => w.item_id));
  }, [works, reorderMode]);

  const displayed = reorderMode
    ? localOrder.map((id) => works.find((w) => w.item_id === id)).filter(Boolean)
    : works;

  const move = (idx, dir) => {
    const j = idx + dir;
    if (j < 0 || j >= localOrder.length) return;
    const next = [...localOrder];
    [next[idx], next[j]] = [next[j], next[idx]];
    setLocalOrder(next);
  };

  const saveOrder = useMutation({
    mutationFn: async () => api.patch("/portfolio/reorder", { item_ids: localOrder }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      qc.invalidateQueries({ queryKey: ["portfolio-public"] });
      toast.success("Order saved");
      setReorderMode(false);
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to save order"),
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
        <div className="flex items-center gap-2">
          {works.length > 1 && !showAdd && (
            reorderMode ? (
              <>
                <button
                  data-testid="save-order-btn"
                  onClick={() => saveOrder.mutate()}
                  disabled={saveOrder.isPending}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black px-4 py-2.5 rounded-md text-sm font-bold flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                >
                  <FloppyDisk weight="fill" size={16} /> {saveOrder.isPending ? "Saving…" : "Save order"}
                </button>
                <button
                  data-testid="cancel-reorder-btn"
                  onClick={() => { setReorderMode(false); setLocalOrder(works.map((w) => w.item_id)); }}
                  className="border border-white/10 hover:bg-white/5 px-4 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2"
                >
                  <X weight="bold" size={14} /> Cancel
                </button>
              </>
            ) : (
              <button
                data-testid="reorder-btn"
                onClick={() => { setReorderMode(true); setEditingId(null); }}
                className="border border-white/10 hover:border-[#E11D48] hover:text-[#E11D48] px-4 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95"
              >
                <DotsSix weight="bold" size={16} /> Rearrange
              </button>
            )
          )}
          {!reorderMode && (
            <button data-testid="add-work-btn" onClick={() => setShowAdd(!showAdd)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95">
              {showAdd ? <X weight="bold" size={16} /> : <Plus weight="bold" size={16} />}
              {showAdd ? "Cancel" : "Add work"}
            </button>
          )}
        </div>
      </header>

      {reorderMode && (
        <div className="mb-6 p-4 rounded-lg border border-[#E11D48]/30 bg-[#E11D48]/5 text-sm text-zinc-300 flex items-start gap-3">
          <DotsSix size={18} className="text-[#E11D48] shrink-0 mt-0.5" weight="bold" />
          <div>
            <div className="font-display font-bold mb-1">Rearrange mode</div>
            <div className="text-xs text-zinc-500">Use the up / down arrows on each card to reorder. This is the order artists appear on the public "Work" section of the landing page. Hit <span className="text-emerald-400 font-semibold">Save order</span> when you're done.</div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14] mb-8 max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48] mb-4">New portfolio item</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Artist / Release name">
              <input data-testid="work-name" value={form.artist_name} onChange={(e) => setForm({ ...form, artist_name: e.target.value })} placeholder="e.g. Divine — Chal Bombay" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Genre">
              <input data-testid="work-genre" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} placeholder="Bhojpuri, Hip-Hop, Pop…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Year (optional)">
              <input data-testid="work-year" type="number" min="1990" max="2100" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="2025" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Cover image URL (optional)">
              <input data-testid="work-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
          </div>
          <p className="text-[11px] text-zinc-500 mt-3">Add song links & a description after creating this item — hit the pencil icon on the card.</p>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayed.map((w, idx) => (
            <PortfolioCard
              key={w.item_id}
              work={w}
              index={idx}
              total={displayed.length}
              reorderMode={reorderMode}
              onMoveUp={() => move(idx, -1)}
              onMoveDown={() => move(idx, 1)}
              isEditing={editingId === w.item_id}
              onEdit={() => setEditingId(w.item_id)}
              onCancel={() => setEditingId(null)}
              onDelete={() => remove.mutate(w.item_id)}
              onSaved={() => setEditingId(null)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PortfolioCard({ work, index, total, reorderMode, onMoveUp, onMoveDown, isEditing, onEdit, onCancel, onDelete, onSaved }) {
  if (isEditing) return <EditForm work={work} onCancel={onCancel} onSaved={onSaved} />;
  return (
    <div data-testid={`portfolio-${work.item_id}`} className={`border rounded-lg overflow-hidden bg-[#0F0F14] group relative flex ${reorderMode ? "border-[#E11D48]/30" : "border-white/10"}`}>
      {reorderMode && (
        <div className="absolute top-2 left-2 z-10 text-[10px] font-mono-jb font-bold bg-[#E11D48] text-white rounded-full w-6 h-6 flex items-center justify-center shadow-lg">
          {index + 1}
        </div>
      )}
      {work.image_url ? (
        <div className="w-32 h-32 shrink-0 overflow-hidden">
          <img src={work.image_url} alt={work.artist_name} className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="w-32 h-32 shrink-0 flex items-center justify-center bg-gradient-to-br from-[#0F0F14] to-[#1A0510]">
          <MusicNotes size={30} weight="duotone" className="text-[#E11D48]/40" />
        </div>
      )}
      <div className="p-4 flex-1 min-w-0 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#E11D48] truncate">{work.genre}</div>
          {work.year && <div className="text-[10px] font-mono-jb text-zinc-500">{work.year}</div>}
        </div>
        <div className="font-display font-bold text-base leading-tight truncate">{work.artist_name}</div>
        {work.description && <div className="text-[11px] text-zinc-500 line-clamp-2 mt-1">{work.description}</div>}
        <div className="flex items-center gap-1.5 mt-auto pt-2 flex-wrap">
          {(work.song_links || []).slice(0, 4).map((s, i) => {
            const { Icon, color } = linkPlatform(s.url);
            return (
              <a key={i} href={s.url} target="_blank" rel="noreferrer noopener" title={s.label || s.url} className={`w-6 h-6 rounded bg-white/5 border border-white/10 hover:border-white/30 flex items-center justify-center ${color}`}>
                <Icon size={12} weight="fill" />
              </a>
            );
          })}
          {(work.song_links || []).length > 4 && <span className="text-[10px] text-zinc-500 font-mono-jb">+{work.song_links.length - 4}</span>}
        </div>
      </div>
      <div className="flex flex-col p-2 gap-1">
        {reorderMode ? (
          <>
            <button
              data-testid={`move-up-${work.item_id}`}
              onClick={onMoveUp}
              disabled={index === 0}
              className="w-8 h-8 rounded bg-white/5 hover:bg-[#E11D48] hover:text-white flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Move up"
            >
              <CaretUp size={14} weight="bold" />
            </button>
            <button
              data-testid={`move-down-${work.item_id}`}
              onClick={onMoveDown}
              disabled={index === total - 1}
              className="w-8 h-8 rounded bg-white/5 hover:bg-[#E11D48] hover:text-white flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Move down"
            >
              <CaretDown size={14} weight="bold" />
            </button>
          </>
        ) : (
          <>
            <button data-testid={`edit-${work.item_id}`} onClick={onEdit} className="w-8 h-8 rounded bg-white/5 hover:bg-[#E11D48] hover:text-white flex items-center justify-center transition-colors" title="Edit">
              <PencilSimple size={14} weight="bold" />
            </button>
            <ConfirmDelete testId={`delete-${work.item_id}`} onConfirm={onDelete} className="w-8 h-8 rounded bg-white/5 hover:bg-red-600" />
          </>
        )}
      </div>
    </div>
  );
}

function EditForm({ work, onCancel, onSaved }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    artist_name: work.artist_name || "",
    genre: work.genre || "",
    year: work.year || "",
    image_url: work.image_url || "",
    description: work.description || "",
    song_links: work.song_links?.length ? [...work.song_links] : [],
  });

  const save = useMutation({
    mutationFn: async () => api.patch(`/portfolio/${work.item_id}`, {
      artist_name: form.artist_name.trim(),
      genre: form.genre.trim(),
      year: form.year === "" ? null : Number(form.year),
      image_url: form.image_url.trim(),
      description: form.description.trim(),
      song_links: form.song_links.filter((s) => (s.url || "").trim()),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      qc.invalidateQueries({ queryKey: ["portfolio-public"] });
      toast.success("Saved");
      onSaved();
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Save failed"),
  });

  const addLink = () => setForm({ ...form, song_links: [...form.song_links, { label: "", url: "" }] });
  const setLink = (i, field, val) => {
    const next = [...form.song_links];
    next[i] = { ...next[i], [field]: val };
    setForm({ ...form, song_links: next });
  };
  const removeLink = (i) => setForm({ ...form, song_links: form.song_links.filter((_, j) => j !== i) });

  return (
    <div data-testid={`edit-portfolio-${work.item_id}`} className="md:col-span-2 lg:col-span-3 border border-[#E11D48]/40 rounded-lg overflow-hidden bg-[#0F0F14]">
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 bg-[#E11D48]/10">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48]">Editing · {work.artist_name}</div>
        <button onClick={onCancel} className="text-zinc-500 hover:text-white"><X size={16} /></button>
      </div>
      <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-4">
          <Field label="Artist / Release name">
            <input data-testid="edit-artist-name" value={form.artist_name} onChange={(e) => setForm({ ...form, artist_name: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Genre">
              <input data-testid="edit-genre" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Year">
              <input data-testid="edit-year" type="number" min="1990" max="2100" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none font-mono-jb" />
            </Field>
          </div>
          <Field label="Cover image URL">
            <div className="flex gap-2">
              <input data-testid="edit-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" className="flex-1 bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none" />
              {form.image_url && (
                <img src={form.image_url} alt="" className="w-10 h-10 rounded object-cover border border-white/10" onError={(e) => { e.currentTarget.style.display = "none"; }} />
              )}
            </div>
          </Field>
          <Field label="Short description (optional)">
            <textarea data-testid="edit-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="A line about the release, project, or role Vedo played." className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none resize-none" />
          </Field>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">Song links</div>
            <button data-testid="add-link-btn" onClick={addLink} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1 rounded flex items-center gap-1"><Plus size={11} weight="bold" /> Add link</button>
          </div>
          <div className="space-y-2">
            {form.song_links.length === 0 && (
              <div className="text-xs text-zinc-500 border border-dashed border-white/10 rounded p-4 text-center">
                No links yet. Add YouTube, Spotify, Instagram or any other URL.
              </div>
            )}
            {form.song_links.map((link, i) => {
              const { Icon, color } = linkPlatform(link.url);
              return (
                <div key={i} className="flex gap-1.5 items-center">
                  <div className={`w-8 h-8 rounded bg-white/5 border border-white/10 flex items-center justify-center ${color}`}>
                    <Icon size={14} weight="fill" />
                  </div>
                  <input
                    data-testid={`link-label-${i}`}
                    value={link.label || ""}
                    onChange={(e) => setLink(i, "label", e.target.value)}
                    placeholder="Label"
                    className="w-24 bg-[#05050A] border border-white/10 rounded-md px-2 py-2 text-xs focus:border-[#E11D48] focus:outline-none"
                  />
                  <input
                    data-testid={`link-url-${i}`}
                    value={link.url}
                    onChange={(e) => setLink(i, "url", e.target.value)}
                    placeholder="https://youtube.com/…"
                    className="flex-1 bg-[#05050A] border border-white/10 rounded-md px-2 py-2 text-xs focus:border-[#E11D48] focus:outline-none font-mono-jb"
                  />
                  {link.url && (
                    <a href={link.url} target="_blank" rel="noreferrer noopener" className="w-8 h-8 rounded bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400"><ArrowSquareOut size={12} weight="bold" /></a>
                  )}
                  <button data-testid={`remove-link-${i}`} onClick={() => removeLink(i)} className="w-8 h-8 rounded bg-white/5 hover:bg-red-600 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white"><Trash size={12} weight="bold" /></button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="px-5 py-3 border-t border-white/10 flex items-center justify-end gap-2 bg-black/20">
        <button onClick={onCancel} className="text-zinc-500 hover:text-white text-sm px-3 py-2">Cancel</button>
        <button
          data-testid="save-portfolio-edit"
          disabled={!form.artist_name || !form.genre || save.isPending}
          onClick={() => save.mutate()}
          className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 px-5 py-2 rounded-md text-sm font-semibold"
        >
          {save.isPending ? "Saving…" : "Save changes"}
        </button>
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
