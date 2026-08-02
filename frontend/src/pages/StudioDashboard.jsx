import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, logout } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { STATUS_LABEL, STATUS_COLOR } from "../lib/status";
import { STYLE_GROUPS, STYLE_SERVICES } from "../lib/styles";
import { SignOut, ArrowRight, Waveform, House, MapPin, WarningCircle, CalendarBlank, UserPlus, X, MusicNotes } from "@phosphor-icons/react";
import SlotManager from "../components/SlotManager";
import ThemeToggle from "../components/ThemeToggle";
import PendingPaymentsPanel from "../components/PendingPaymentsPanel";
import BrandLogo from "../components/BrandLogo";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function StudioDashboard() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const { data: projects = [] } = useQuery({ queryKey: ["projects"], queryFn: async () => (await api.get("/projects")).data });
  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });
  const myStudio = studios.find((s) => s.studio_id === user?.studio_id);

  const onLogout = async () => { await logout(); setUser(null); navigate("/"); };

  const active = projects.filter((p) => p.status !== "delivered");
  const done = projects.filter((p) => p.status === "delivered");

  return (
    <div className="min-h-screen bg-[#05050A] text-white flex">
      <aside className="hidden lg:flex flex-col w-64 border-r border-white/10 bg-[#0A0A10] p-6">
        <Link to="/" className="flex items-center gap-2 mb-2">
          <BrandLogo size="sm" />
        </Link>
        <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#E11D48] mb-8">Studio console</div>
        <nav className="flex flex-col gap-1 text-sm">
          <a href="#projects" className="flex items-center gap-3 px-3 py-2 rounded-md bg-white/10 text-white">
            <Waveform size={18} weight="duotone" /> Projects
          </a>
          <a href="#slots" className="flex items-center gap-3 px-3 py-2 rounded-md text-zinc-400 hover:text-white hover:bg-white/5">
            <CalendarBlank size={18} weight="duotone" /> Slots
          </a>
        </nav>
        <div className="mt-auto pt-6 border-t border-white/10">
          <Link to="/" className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white mb-3">
            <House size={14} /> Public site
          </Link>
          <div className="flex items-center gap-3 mb-3">
            {user?.picture ? <img src={user.picture} alt="" className="w-9 h-9 rounded-full" /> : <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center text-sm font-bold">{user?.name?.[0]}</div>}
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user?.name}</div>
              <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Studio staff</div>
            </div>
          </div>
          <button data-testid="logout-btn" onClick={onLogout} className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white">
            <SignOut size={14} /> Sign out
          </button>
          <div className="mt-3"><ThemeToggle /></div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-6 lg:p-12">
        {!myStudio ? (
          <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-8 max-w-2xl">
            <WarningCircle size={28} weight="duotone" className="text-amber-400 mb-3" />
            <h2 className="font-display font-bold text-2xl mb-2">No studio assigned yet</h2>
            <p className="text-zinc-400">Ask the owner to assign your account to one of the 3 studios from <span className="font-mono-jb">/admin/staff</span>. Once assigned, you'll see every project that comes into that studio here.</p>
          </div>
        ) : (
          <>
            <header className="mb-10 flex items-end justify-between flex-wrap gap-4">
              <div>
                <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3 flex items-center gap-2">
                  <MapPin size={14} weight="fill" /> {myStudio.location}
                </div>
                <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">{myStudio.name}</h1>
                <p className="text-zinc-500 mt-2">You have {active.length} active project{active.length === 1 ? "" : "s"} in {myStudio.name}. Deliver them and hand them back to the artist.</p>
              </div>
              <WalkinButton studioId={myStudio.studio_id} />
            </header>

            <div className="mb-8">
              <PendingPaymentsPanel />
            </div>

            <ProjectSection title="Active" projects={active} navigate={navigate} />
            {done.length > 0 && <div className="mt-10"><ProjectSection title="Delivered" projects={done} navigate={navigate} /></div>}

            <section id="slots" className="mt-12 border-t border-white/10 pt-10">
              <div className="mb-6">
                <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-2 flex items-center gap-2">
                  <CalendarBlank size={14} weight="fill" /> Schedule
                </div>
                <h2 className="font-display font-bold text-2xl tracking-tight">{myStudio.name} slots</h2>
                <p className="text-zinc-500 text-sm mt-1">Post availability so artists know when the studio is open. Mark blocked hours to hide the studio from bookings.</p>
              </div>
              <SlotManager studioId={myStudio.studio_id} canEdit={true} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function WalkinButton({ studioId }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const initial = { artist_name: "", artist_email: "", artist_phone: "", title: "", service: "recording", style: "", quoted_amount: 15000, amount_paid: 0, notes: "" };
  const [form, setForm] = useState(initial);

  // Fetch studios so we can auto-price using this studio's service_rates + style_rates
  const { data: studios = [] } = useQuery({ queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data });
  const myStudio = studios.find((s) => s.studio_id === studioId);
  const styleRate = form.style ? (myStudio?.style_rates?.[form.style] ?? null) : null;
  const svcRate = myStudio?.service_rates?.[form.service] ?? null;
  // For bundle-full: mirror the style rate directly (same rule as artist Apply form)
  const effectiveRate = form.service === "bundle-full"
    ? (styleRate != null ? styleRate : svcRate)
    : (STYLE_SERVICES.has(form.service) && styleRate != null ? styleRate : svcRate);

  // Auto-sync quoted_amount when service/style changes
  React.useEffect(() => {
    if (effectiveRate != null && effectiveRate !== form.quoted_amount) {
      setForm((f) => ({ ...f, quoted_amount: effectiveRate }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.service, form.style, myStudio]);

  const create = useMutation({
    mutationFn: async () => api.post("/projects/walk-in", form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Walk-in intake created");
      setOpen(false);
      setForm(initial);
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed"),
  });
  return (
    <>
      <button data-testid="walkin-open-btn" onClick={() => setOpen(true)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95">
        <UserPlus weight="bold" size={16} /> Add walk-in artist
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-[#0F0F14] border border-white/10 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48] mb-1">New intake</div>
                <h2 className="font-display font-black text-2xl tracking-tighter">Walk-in artist</h2>
              </div>
              <button data-testid="walkin-close" onClick={() => setOpen(false)} className="w-8 h-8 rounded hover:bg-white/10 flex items-center justify-center"><X size={16} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Artist name *"><input data-testid="walkin-name" required value={form.artist_name} onChange={(e) => setForm({ ...form, artist_name: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" /></Field>
                <Field label="Phone"><input data-testid="walkin-phone" value={form.artist_phone} onChange={(e) => setForm({ ...form, artist_phone: e.target.value })} placeholder="+91…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none font-mono-jb" /></Field>
                <Field label="Email (optional)"><input data-testid="walkin-email" type="email" value={form.artist_email} onChange={(e) => setForm({ ...form, artist_email: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" /></Field>
              </div>
              <Field label="Project title *"><input data-testid="walkin-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Rahul — Single track" className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" /></Field>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Service">
                  <select data-testid="walkin-service" value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value, style: STYLE_SERVICES.has(e.target.value) ? form.style : "" })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none">
                    <option value="recording">Recording</option>
                    <option value="mix-master">Mixing + Mastering</option>
                    <option value="music">Music</option>
                    <option value="bundle-full">Full Bundle (Rec + M+M + Music)</option>
                    <option value="lyrics">Lyrics</option>
                    <option value="composition">Composition</option>
                    <option value="film-production">Film Production</option>
                    <option value="music-video">Music Videos</option>
                    <option value="podcast">Podcast</option>
                  </select>
                </Field>
                {STYLE_SERVICES.has(form.service) && (
                  <Field label="Style *">
                    <select data-testid="walkin-style" required value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none">
                      <option value="">Choose style…</option>
                      {STYLE_GROUPS.map((g) => (
                        <optgroup key={g.group} label={g.group}>
                          {g.styles.map((s) => {
                            const r = myStudio?.style_rates?.[s];
                            return <option key={s} value={s}>{s}{r != null ? ` — ₹${r.toLocaleString()}` : ""}</option>;
                          })}
                        </optgroup>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Total quote (INR)"><input data-testid="walkin-quote" type="number" min={0} step={500} value={form.quoted_amount} onChange={(e) => setForm({ ...form, quoted_amount: Number(e.target.value) })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm font-mono-jb focus:border-[#E11D48] focus:outline-none" /></Field>
                <Field label="Cash collected now"><input data-testid="walkin-paid" type="number" min={0} step={500} value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: Number(e.target.value) })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm font-mono-jb focus:border-[#E11D48] focus:outline-none" /></Field>
              </div>
              <Field label="Notes"><textarea data-testid="walkin-notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} placeholder="Anything the engineer should know…" className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none resize-none" /></Field>
              <div className="text-xs text-zinc-500 border-t border-white/10 pt-4"><MusicNotes size={12} weight="fill" className="inline text-[#E11D48] mr-1" /> The project will be created in this studio and assigned to you. Status auto-set based on cash collected.</div>
            </div>
            <div className="flex gap-3 p-6 border-t border-white/10 bg-[#05050A]">
              <button data-testid="walkin-submit" disabled={!form.artist_name || !form.title || create.isPending} onClick={() => create.mutate()} className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 px-6 py-2.5 rounded-md text-sm font-semibold flex-1">
                {create.isPending ? "Creating…" : "Create walk-in project"}
              </button>
              <button onClick={() => setOpen(false)} className="text-zinc-500 hover:text-white px-4 py-2.5 text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1.5">{label}</div>
      {children}
    </div>
  );
}

function ProjectSection({ title, projects, navigate }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display font-bold text-xl tracking-tight">{title}</h2>
        <span className="text-xs text-zinc-500 uppercase tracking-wider font-mono-jb">{projects.length}</span>
      </div>
      {projects.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-lg p-10 text-center text-sm text-zinc-500">Nothing here yet.</div>
      ) : (
        <div className="grid gap-3">
          {projects.map((p) => (
            <button key={p.project_id} data-testid={`assignment-${p.project_id}`} onClick={() => navigate(`/project/${p.project_id}`)} className="group border border-white/10 hover:border-[#E11D48]/50 rounded-lg p-5 bg-[#0F0F14] hover:bg-[#12121A] transition-all text-left flex items-center gap-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status]}`}><span className="w-1.5 h-1.5 rounded-full bg-current" />{STATUS_LABEL[p.status]}</span>
                  <span className="text-xs text-zinc-500 font-mono-jb">{p.service}</span>
                </div>
                <div className="font-display font-bold text-lg truncate">{p.title}</div>
                <div className="text-xs text-zinc-500 mt-1 flex flex-wrap gap-x-2 gap-y-0.5 items-center">
                  <span>{p.artist_name}</span>
                  <span className="text-zinc-700">·</span>
                  <span>{p.genre || "—"}</span>
                  {p.artist_phone && <>
                    <span className="text-zinc-700">·</span>
                    <span className="font-mono-jb text-zinc-400">{p.artist_phone}</span>
                  </>}
                  {p.created_at && <>
                    <span className="text-zinc-700">·</span>
                    <span className="font-mono-jb text-zinc-500">Applied {new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                  </>}
                </div>
              </div>
              <ArrowRight size={18} className="text-zinc-600 group-hover:text-[#E11D48] group-hover:translate-x-1 transition-all" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
