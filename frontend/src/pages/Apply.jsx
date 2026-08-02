import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { toast } from "sonner";
import { ArrowLeft, MusicNotes, Clock, Calendar as CalendarIcon } from "@phosphor-icons/react";
import { Popover, PopoverTrigger, PopoverContent } from "../components/ui/popover";
import { Calendar } from "../components/ui/calendar";
import { STYLE_GROUPS, STYLE_SERVICES } from "../lib/styles";

const SERVICES = [
  { id: "recording", label: "Recording" },
  { id: "mix-master", label: "Mixing + Mastering" },
  { id: "music", label: "Music" },
  { id: "bundle-full", label: "Full Bundle" },
  { id: "lyrics", label: "Lyrics" },
  { id: "composition", label: "Composition" },
  { id: "film-production", label: "Film Production" },
  { id: "music-video", label: "Music Videos" },
  { id: "podcast", label: "Podcast" },
];

export default function Apply() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params] = useSearchParams();

  const [form, setForm] = useState({
    title: "", genre: "", service: "recording",
    studio_id: params.get("studio_id") || "",
    session_date: params.get("date") || "",
    notes: "", reference_url: "", quoted_amount: 0,
    slot_id: params.get("slot_id") || "",
    artist_phone: "",
    style: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const { data: studios = [] } = useQuery({
    queryKey: ["studios"], queryFn: async () => (await api.get("/studios")).data,
  });

  const selectedStudio = studios.find((s) => s.studio_id === form.studio_id);
  const rateFor = (svc) => selectedStudio?.service_rates?.[svc] ?? null;
  const styleRateFor = (style) => selectedStudio?.style_rates?.[style] ?? null;
  // "from" price when no studio picked yet: min across all studios (fallback = 0 while loading)
  const minRateFor = (svc) => {
    const arr = studios.map((s) => s.service_rates?.[svc]).filter((n) => typeof n === "number");
    return arr.length ? Math.min(...arr) : null;
  };

  // Full Bundle price is derived: style_rate (Recording + Music for that style) + Mix+Master.
  // So when the owner changes a style rate, the bundle price for that style automatically updates.
  const bundlePriceFor = (svc, style) => {
    if (svc !== "bundle-full") return null;
    const mm = rateFor("mix-master");
    const sr = style ? styleRateFor(style) : null;
    if (sr != null && mm != null) return sr + mm;
    // No style yet — use the studio's flat bundle rate as a placeholder
    return rateFor("bundle-full");
  };

  // Compute the effective per-service rate on the current studio (may fold-in the style).
  const effectiveServiceRate = (svc) => {
    if (svc === "bundle-full") return bundlePriceFor(svc, form.style);
    if (STYLE_SERVICES.has(svc) && form.style) return styleRateFor(form.style);
    return rateFor(svc);
  };

  // Keep quoted_amount in sync with selected studio + service + style.
  useEffect(() => {
    const nextRate = effectiveServiceRate(form.service);
    if (nextRate != null && nextRate !== form.quoted_amount) {
      setForm((f) => ({ ...f, quoted_amount: nextRate }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.studio_id, form.service, form.style, studios]);

  // If a slot is pre-selected, fetch it to display a summary
  const slotSummary = params.get("slot_id") ? {
    slot_id: params.get("slot_id"),
    studio_id: params.get("studio_id"),
    date: params.get("date"),
    start: params.get("start"),
    end: params.get("end"),
  } : null;

  const update = (k, v) => setForm({ ...form, [k]: v });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.studio_id) { toast.error("Fill title & studio"); return; }
    if (!form.artist_phone.trim()) { toast.error("Please add your mobile number"); return; }
    if (STYLE_SERVICES.has(form.service) && !form.style) { toast.error("Please pick a style"); return; }
    if (!form.quoted_amount) { toast.error("Pick a service & studio to get a price"); return; }
    setSubmitting(true);
    try {
      const { data } = await api.post("/projects", form);
      toast.success("Application submitted!");
      navigate(`/project/${data.project_id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed");
    } finally { setSubmitting(false); }
  };

  return (
    <div className="min-h-screen bg-[#05050A] text-white">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <button data-testid="back-btn" onClick={() => navigate("/dashboard")} className="text-zinc-400 hover:text-white flex items-center gap-2 mb-8 text-sm">
          <ArrowLeft size={16} /> Back to dashboard
        </button>
        <div className="mb-10">
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-4">New Application</div>
          <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">Tell us about<br />your project.</h1>
        </div>

        {slotSummary && (
          <div className="border border-[#E11D48]/30 bg-[#E11D48]/5 rounded-lg p-5 mb-8 flex items-center gap-4">
            <Clock size={24} weight="fill" className="text-[#E11D48] flex-shrink-0" />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-[#E11D48] mb-1">Slot reserved for booking</div>
              <div className="text-sm text-white">{studios.find((s) => s.studio_id === slotSummary.studio_id)?.name || slotSummary.studio_id} · {slotSummary.date && new Date(slotSummary.date + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · <span className="font-mono-jb">{slotSummary.start}–{slotSummary.end}</span></div>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-6">
          <Field label="Project title">
            <input data-testid="input-title" required value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="e.g. Midnight EP" className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none" />
          </Field>
          <Field label="Mobile number">
            <input
              data-testid="input-phone"
              type="tel"
              required
              value={form.artist_phone}
              onChange={(e) => update("artist_phone", e.target.value)}
              placeholder="+91 98xxx xxxxx"
              className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none font-mono-jb"
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Genre">
              <input data-testid="input-genre" value={form.genre} onChange={(e) => update("genre", e.target.value)} placeholder="Hip-Hop, Rock, Pop…" className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Session date (optional)">
              <Popover>
                <PopoverTrigger asChild>
                  <button data-testid="input-date" type="button" className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 text-left focus:border-[#E11D48] focus:outline-none flex items-center gap-2 hover:border-white/30 transition-colors">
                    <CalendarIcon size={16} className="text-zinc-500" />
                    <span className={form.session_date ? "text-white" : "text-zinc-500"}>
                      {form.session_date ? new Date(form.session_date + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Pick a date"}
                    </span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-[#0F0F14] border-white/10" align="start">
                  <Calendar
                    mode="single"
                    selected={form.session_date ? new Date(form.session_date + "T00:00") : undefined}
                    onSelect={(d) => update("session_date", d ? d.toISOString().slice(0, 10) : "")}
                    disabled={(d) => d < new Date(new Date().setHours(0,0,0,0))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </Field>
          </div>
          {STYLE_SERVICES.has(form.service) && (
            <Field label="Style">
              <select
                data-testid="input-style"
                required
                value={form.style}
                onChange={(e) => update("style", e.target.value)}
                className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none appearance-none"
              >
                <option value="">Choose your style…</option>
                {STYLE_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.styles.map((s) => {
                      const r = form.studio_id ? styleRateFor(s) : null;
                      return (
                        <option key={s} value={s}>
                          {s}{r != null ? ` — ₹${r.toLocaleString()}` : ""}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
              <p className="text-[11px] text-zinc-500 mt-1.5">
                {form.studio_id ? "Rate is picked from the studio's per-style pricing." : "Pick a studio below to see the exact style rate."}
              </p>
            </Field>
          )}

          <Field label="Service">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {SERVICES.map((s) => {
                // Tile price: for style-services show the style rate, for bundle show the derived total.
                let rate;
                if (form.studio_id) {
                  rate = effectiveServiceRate(s.id);
                } else {
                  rate = minRateFor(s.id);
                }
                const isBundle = s.id === "bundle-full";
                return (
                  <button key={s.id} type="button" data-testid={`service-${s.id}`}
                    onClick={() => setForm({ ...form, service: s.id, quoted_amount: effectiveServiceRate(s.id) ?? form.quoted_amount, style: STYLE_SERVICES.has(s.id) ? form.style : "" })}
                    className={`p-4 rounded-md border text-left transition-all relative ${form.service === s.id ? "border-[#E11D48] bg-[#E11D48]/10" : isBundle ? "border-[#E11D48]/40 bg-[#E11D48]/5 hover:border-[#E11D48]" : "border-white/10 hover:border-white/30"}`}>
                    {isBundle && (
                      <span className="absolute top-1.5 right-1.5 text-[8px] font-bold tracking-widest px-1.5 py-0.5 rounded bg-[#E11D48] text-white uppercase">Best value</span>
                    )}
                    <MusicNotes size={20} className="text-[#E11D48] mb-2" />
                    <div className="font-semibold text-sm">{s.label}</div>
                    {isBundle && (
                      <div className="text-[10px] text-zinc-400 mt-0.5 leading-tight">
                        {form.style && form.studio_id ? `${form.style} + Mix+Master` : "Recording + Mix+Master + Music"}
                      </div>
                    )}
                    <div className="text-xs text-zinc-500 mt-1">
                      {rate != null ? (form.studio_id ? `₹${rate.toLocaleString()}` : `from ₹${rate.toLocaleString()}`) : "—"}
                    </div>
                  </button>
                );
              })}
            </div>
            {!form.studio_id && <p className="text-[11px] text-zinc-500 mt-2">Prices are the lowest across our studios. Pick a studio below to see its exact rate.</p>}
          </Field>
          <Field label="Studio">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {studios.map((st) => (
                <button key={st.studio_id} type="button" data-testid={`studio-pick-${st.studio_id}`}
                  onClick={() => update("studio_id", st.studio_id)}
                  className={`p-4 rounded-md border text-left transition-all ${form.studio_id === st.studio_id ? "border-[#E11D48] bg-[#E11D48]/10" : "border-white/10 hover:border-white/30"}`}>
                  <div className="font-semibold text-sm">{st.name}</div>
                  <div className="text-xs text-zinc-500 mt-1">{st.location}</div>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Quoted amount (INR)">
            <input data-testid="input-amount" type="number" min={1000} step={500} value={form.quoted_amount} onChange={(e) => update("quoted_amount", Number(e.target.value))} className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none font-mono-jb" />
            <p className="text-xs text-zinc-500 mt-2">50% (₹{(form.quoted_amount / 2).toLocaleString()}) is due to confirm. Remaining 50% before delivery.</p>
          </Field>
          <Field label="Reference track URL (optional)">
            <input data-testid="input-ref" value={form.reference_url} onChange={(e) => update("reference_url", e.target.value)} placeholder="https://…" className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none" />
          </Field>
          <Field label="Project notes">
            <textarea data-testid="input-notes" value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={4} placeholder="Tell us about vibe, references, deadlines…" className="w-full bg-[#0F0F14] border border-white/10 rounded-md px-4 py-3 focus:border-[#E11D48] focus:outline-none" />
          </Field>
          <button data-testid="submit-application-btn" disabled={submitting} type="submit" className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 w-full py-4 rounded-md font-semibold transition-all active:scale-95">
            {submitting ? "Submitting…" : slotSummary ? "Confirm slot & submit →" : "Submit application →"}
          </button>
        </form>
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
