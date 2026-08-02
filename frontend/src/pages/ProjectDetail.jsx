import React, { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, API } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import DashboardShell from "./DashboardShell";
import { STATUS_LABEL, STATUS_COLOR, STATUS_ORDER } from "../lib/status";
import { ArrowLeft, UploadSimple, PaperPlaneTilt, CheckCircle, Waveform, LockKey, DownloadSimple, Copy, ClockCountdown, XCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import WaveformPlayer from "../components/WaveformPlayer";

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");

  const { data: p } = useQuery({ queryKey: ["proj", id], queryFn: async () => (await api.get(`/projects/${id}`)).data });
  const { data: messages = [] } = useQuery({ queryKey: ["msgs", id], queryFn: async () => (await api.get(`/messages/${id}`)).data, refetchInterval: 5000 });

  const sendMsg = useMutation({
    mutationFn: async () => api.post("/messages", { project_id: id, text: msg }),
    onSuccess: () => { setMsg(""); qc.invalidateQueries({ queryKey: ["msgs", id] }); },
  });
  const updateStatus = useMutation({
    mutationFn: async (status) => api.patch(`/projects/${id}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["proj", id] }); toast.success("Status updated"); },
  });

  if (!p) return <DashboardShell><div className="p-12 text-zinc-400">Loading…</div></DashboardShell>;

  const totalRs = (p.quoted_amount_paise || 0) / 100;
  const paidRs = (p.paid_paise || 0) / 100;
  const fullyPaid = paidRs >= totalRs;
  const halfPaid = paidRs >= totalRs / 2;

  const downloadInvoice = async (phase) => {
    try {
      const res = await api.get(`/projects/${id}/invoice`, { params: { phase }, responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url; a.download = `vedo-invoice-${id.slice(0,10)}-${phase}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    } catch (e) { toast.error(e.response?.status === 404 ? "No invoice yet for this phase" : "Could not download invoice"); }
  };

  return (
    <DashboardShell>
      <div className="p-6 lg:p-12 max-w-6xl">
        <button onClick={() => navigate("/dashboard")} className="text-zinc-400 hover:text-white flex items-center gap-2 mb-6 text-sm">
          <ArrowLeft size={16} /> Back
        </button>

        <header className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${STATUS_COLOR[p.status]}`}>{STATUS_LABEL[p.status]}</span>
            <span className="text-xs text-zinc-500 font-mono-jb uppercase">{p.service}</span>
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">{p.title}</h1>
          {p.style && (
            <div className="mt-2 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded bg-[#E11D48]/15 text-[#F43F5E]" data-testid="proj-style">
              Style · {p.style}
            </div>
          )}
          <div className="text-zinc-500 mt-2 flex flex-wrap gap-x-3 gap-y-1 items-center text-sm">
            <span>{p.artist_name}</span>
            <span className="text-zinc-700">·</span>
            <span>{p.genre || "—"}</span>
            <span className="text-zinc-700">·</span>
            <a href={`mailto:${p.artist_email}`} className="hover:text-[#E11D48] transition-colors">{p.artist_email}</a>
            {p.artist_phone && <>
              <span className="text-zinc-700">·</span>
              <a href={`tel:${p.artist_phone.replace(/\s+/g, "")}`} data-testid="proj-phone" className="hover:text-[#E11D48] transition-colors font-mono-jb">{p.artist_phone}</a>
            </>}
            {p.created_at && <>
              <span className="text-zinc-700">·</span>
              <span data-testid="proj-applied-date" className="text-zinc-500">Applied {new Date(p.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
            </>}
          </div>
        </header>

        {/* Status timeline */}
        <div className="mb-10 border border-white/10 rounded-lg p-6 bg-[#0F0F14] overflow-x-auto">
          <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-4">Progress</div>
          <div className="flex gap-2 items-center min-w-max">
            {STATUS_ORDER.map((s, i) => {
              const currentIdx = STATUS_ORDER.indexOf(p.status);
              const done = i <= currentIdx;
              return (
                <React.Fragment key={s}>
                  <div className={`flex flex-col items-center gap-2 min-w-[80px] ${done ? "" : "opacity-30"}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${done ? "bg-[#E11D48]" : "bg-white/10"}`}>
                      {done && <CheckCircle weight="fill" size={16} className="text-white" />}
                    </div>
                    <div className="text-[10px] text-center uppercase tracking-widest text-zinc-400">{STATUS_LABEL[s]}</div>
                  </div>
                  {i < STATUS_ORDER.length - 1 && <div className={`h-px flex-1 min-w-[20px] ${i < currentIdx ? "bg-[#E11D48]" : "bg-white/10"}`} />}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Payment card */}
            <PaymentCard project={p} user={user} halfPaid={halfPaid} fullyPaid={fullyPaid} onPaid={() => qc.invalidateQueries({ queryKey: ["proj", id] })} onDownloadInvoice={downloadInvoice} />

            {/* Deliverable */}
            <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-bold text-lg">Deliverable</h3>
                {(user.role === "owner" || user.role === "staff") && (
                  <UploadBtn projectId={id} onDone={() => qc.invalidateQueries({ queryKey: ["proj", id] })} />
                )}
              </div>
              {p.deliverable_path ? (
                <AudioPreview projectId={id} filename={p.deliverable_filename} artistBlocked={user.role === "artist" && !fullyPaid} />
              ) : (
                <p className="text-sm text-zinc-500">No deliverable uploaded yet.</p>
              )}
            </div>

            {/* Messages */}
            <div className="border border-white/10 rounded-lg overflow-hidden bg-[#0F0F14]">
              <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
                <h3 className="font-display font-bold text-lg">Messages</h3>
                <span className="text-[10px] font-mono-jb text-zinc-500 uppercase tracking-widest">{messages.length} thread</span>
              </div>
              <div className="msg-scroll px-5 py-5 space-y-4 max-h-[380px] overflow-y-auto">
                {messages.length === 0 && (
                  <div className="text-center py-10">
                    <PaperPlaneTilt size={22} weight="duotone" className="mx-auto text-zinc-500 mb-2" />
                    <p className="text-sm text-zinc-500">No messages yet. Say hi to the studio.</p>
                  </div>
                )}
                {messages.map((m) => {
                  const mine = m.user_id === user.user_id;
                  const initial = (m.user_name || "?").trim()[0]?.toUpperCase();
                  const when = m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
                  return (
                    <div key={m.message_id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${mine ? "bg-[#E11D48] text-white" : "msg-avatar"}`}>{initial}</div>
                      <div className={`max-w-[75%] ${mine ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
                        <div className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 px-1 ${mine ? "text-right" : ""}`}>
                          {m.user_name} · <span className="text-zinc-500">{m.role}</span>{when ? <> · <span className="font-mono-jb normal-case tracking-normal">{when}</span></> : null}
                        </div>
                        <div className={`px-3.5 py-2.5 rounded-2xl leading-snug ${mine ? "bg-[#E11D48] text-white rounded-br-md msg-mine-shadow" : "msg-other rounded-bl-md"}`}>
                          <div className="text-sm whitespace-pre-wrap break-words">{m.text}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-white/10 px-4 py-3 flex gap-2 msg-composer">
                <input
                  data-testid="msg-input"
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && msg.trim() && sendMsg.mutate()}
                  placeholder="Type a message…"
                  className="flex-1 bg-transparent border border-white/10 rounded-lg px-4 py-2.5 focus:border-[#E11D48] focus:outline-none text-sm placeholder:text-zinc-500"
                />
                <button
                  data-testid="msg-send"
                  disabled={!msg.trim() || sendMsg.isPending}
                  onClick={() => msg.trim() && sendMsg.mutate()}
                  className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-40 disabled:cursor-not-allowed px-4 rounded-lg flex items-center gap-1 text-sm font-semibold text-white transition-all active:scale-95"
                >
                  <PaperPlaneTilt weight="fill" size={16} /> Send
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
              <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">Amount</div>
              <div className="font-display font-black text-3xl font-mono-jb">₹{totalRs.toLocaleString()}</div>
              <div className="mt-3 text-sm text-zinc-400">Paid: <span className="text-emerald-400 font-mono-jb">₹{paidRs.toLocaleString()}</span></div>
              <div className="mt-2 h-1.5 rounded-full bg-white/5 overflow-hidden">
                <div className="h-full bg-[#E11D48]" style={{ width: `${Math.min(100, (paidRs / (totalRs || 1)) * 100)}%` }} />
              </div>
            </div>

            {(user.role === "owner" || user.role === "staff") && (
              <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">Update status</div>
                <select data-testid="status-select" defaultValue={p.status} onChange={(e) => updateStatus.mutate(e.target.value)} className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm">
                  {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </div>
            )}

            {user.role === "owner" && (
              <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">Studio</div>
                <div className="text-sm text-zinc-300">{p.studio_id}</div>
                <p className="text-xs text-zinc-500 mt-2">Anyone logged in with this studio's account can work on this project. Manage studio staff from <span className="font-mono-jb text-[#E11D48]">/admin/staff</span>.</p>
              </div>
            )}

            {p.notes && (
              <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">Notes</div>
                <p className="text-sm text-zinc-300 whitespace-pre-wrap">{p.notes}</p>
              </div>
            )}
            {p.reference_url && (
              <a href={p.reference_url} target="_blank" rel="noreferrer" className="block border border-white/10 rounded-lg p-6 bg-[#0F0F14] hover:border-[#E11D48]/50">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-1">Reference</div>
                <div className="text-sm text-[#E11D48] truncate">{p.reference_url}</div>
              </a>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

function UploadBtn({ projectId, onDone }) {
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", file);
      await api.post(`/projects/${projectId}/deliverable`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Uploaded!"); onDone();
    } catch (e) { toast.error("Upload failed"); }
    finally { setBusy(false); }
  };
  return (
    <>
      <input ref={ref} data-testid="upload-file" type="file" accept="audio/*" onChange={onFile} className="hidden" />
      <button data-testid="upload-btn" onClick={() => ref.current?.click()} disabled={busy} className="bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 rounded-md text-sm flex items-center gap-2 disabled:opacity-50">
        <UploadSimple size={16} /> {busy ? "Uploading…" : "Upload deliverable"}
      </button>
    </>
  );
}

function AudioPreview({ projectId, filename, artistBlocked }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url;
    (async () => {
      const res = await api.get(`/projects/${projectId}/stream`, { responseType: "blob" });
      url = URL.createObjectURL(res.data);
      setSrc(url);
    })();
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [projectId]);

  if (!src) return <div className="text-xs text-zinc-500">Loading audio…</div>;
  return <WaveformPlayer src={src} artistBlocked={artistBlocked} filename={filename} />;
}

function PaymentCard({ project, user, halfPaid, fullyPaid, onPaid, onDownloadInvoice }) {
  const { data: cfg } = useQuery({ queryKey: ["upi-cfg"], queryFn: async () => (await api.get("/payments/config")).data });
  const { data: pays = [] } = useQuery({
    queryKey: ["proj-pays", project.project_id],
    queryFn: async () => (await api.get(`/projects/${project.project_id}/payments`)).data,
    refetchInterval: 8000,
  });

  const pendingInitial = pays.find((x) => x.phase === "initial" && x.status === "pending_confirmation");
  const pendingFinal = pays.find((x) => (x.phase === "final" || x.phase === "full") && x.status === "pending_confirmation");

  if (user.role !== "artist") return null;

  if (fullyPaid) return (
    <div className="border border-emerald-500/30 bg-emerald-500/5 rounded-lg p-6">
      <div className="flex items-center gap-3 mb-4">
        <CheckCircle weight="fill" size={24} className="text-emerald-400" />
        <div>
          <div className="font-display font-bold">Fully paid</div>
          <div className="text-sm text-zinc-400">You can download the deliverable.</div>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button data-testid="dl-invoice-initial" onClick={() => onDownloadInvoice("initial")} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded flex items-center gap-1.5">
          <DownloadSimple size={12} weight="bold" /> Invoice 50%
        </button>
        <button data-testid="dl-invoice-final" onClick={() => onDownloadInvoice("final")} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded flex items-center gap-1.5">
          <DownloadSimple size={12} weight="bold" /> Invoice final 50%
        </button>
      </div>
    </div>
  );

  return (
    <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14]">
      <div className="flex items-center justify-between mb-4">
        <div className="text-xs font-bold uppercase tracking-widest text-zinc-500">Payment · Manual UPI</div>
        {cfg?.upi_id && (
          <UpiIdChip upi={cfg.upi_id} />
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <PayPhaseCard
          label="Initial 50%"
          amount={(project.quoted_amount_paise || 0) / 200}
          done={halfPaid}
          pending={pendingInitial}
          disabled={false}
          projectId={project.project_id}
          phase="initial"
          onPaid={onPaid}
          testIdPrefix="pay-initial"
        />
        <PayPhaseCard
          label="Final 50%"
          amount={((project.quoted_amount_paise || 0) - (project.paid_paise || 0)) / 100}
          done={fullyPaid}
          pending={pendingFinal}
          disabled={project.status !== "final_payment_pending"}
          disabledLabel={!halfPaid ? "Pay initial first" : project.status !== "final_payment_pending" ? "Studio hasn't marked final due" : ""}
          projectId={project.project_id}
          phase="final"
          onPaid={onPaid}
          testIdPrefix="pay-final"
        />
      </div>

      <p className="text-[11px] text-zinc-500 mt-4 leading-relaxed">
        Pay via any UPI app to <span className="font-mono-jb text-zinc-300">{cfg?.upi_id || "…"}</span>, then enter the 12-digit UTR / reference number here so we can confirm. You'll be able to download the master once fully paid.
      </p>
    </div>
  );
}

function UpiIdChip({ upi }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(upi); toast.success("UPI ID copied"); }
    catch { toast.error("Copy failed"); }
  };
  return (
    <button data-testid="copy-upi-btn" onClick={copy} className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 rounded flex items-center gap-1.5 font-mono-jb text-zinc-300">
      <Copy size={12} /> {upi}
    </button>
  );
}

function PayPhaseCard({ label, amount, done, pending, disabled, disabledLabel, projectId, phase, onPaid, testIdPrefix }) {
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  const submit = useMutation({
    mutationFn: async () => api.post(`/payments/${projectId}/submit`, { phase, utr: utr.trim(), note: note.trim() || undefined }),
    onSuccess: () => {
      toast.success("Payment submitted. Awaiting confirmation.");
      setUtr(""); setNote(""); setOpen(false);
      qc.invalidateQueries({ queryKey: ["proj-pays", projectId] });
      onPaid?.();
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Could not submit payment"),
  });

  if (done) {
    return (
      <div className="p-4 rounded-md border border-emerald-500/30 bg-emerald-500/5">
        <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">{label}</div>
        <div className="font-display font-black text-xl font-mono-jb">₹{amount.toLocaleString()}</div>
        <div className="text-xs text-emerald-400 mt-2 flex items-center gap-1"><CheckCircle size={12} weight="fill" /> Paid</div>
      </div>
    );
  }

  if (pending) {
    return (
      <div className="p-4 rounded-md border border-amber-500/30 bg-amber-500/5" data-testid={`${testIdPrefix}-pending`}>
        <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">{label}</div>
        <div className="font-display font-black text-xl font-mono-jb">₹{amount.toLocaleString()}</div>
        <div className="text-xs text-amber-400 mt-2 flex items-center gap-1.5">
          <ClockCountdown size={12} weight="fill" /> Awaiting confirmation
        </div>
        <div className="text-[10px] text-zinc-500 mt-1 font-mono-jb truncate">UTR: {pending.utr}</div>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-md border ${disabled ? "border-white/5 opacity-50" : "border-white/10"}`}>
      <div className="text-[10px] uppercase tracking-widest text-zinc-500 mb-1">{label}</div>
      <div className="font-display font-black text-xl font-mono-jb">₹{amount.toLocaleString()}</div>
      {!open ? (
        <button
          data-testid={`${testIdPrefix}-btn`}
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="mt-3 w-full bg-[#E11D48] hover:bg-[#F43F5E] py-2 rounded text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {disabled ? (disabledLabel || "Locked") : "I've paid – enter UTR"}
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <input
            data-testid={`${testIdPrefix}-utr`}
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            placeholder="UTR / UPI Ref #"
            maxLength={30}
            className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm font-mono-jb focus:border-[#E11D48] focus:outline-none"
          />
          <input
            data-testid={`${testIdPrefix}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            className="w-full bg-[#05050A] border border-white/10 rounded-md px-3 py-2 text-sm focus:border-[#E11D48] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              data-testid={`${testIdPrefix}-submit`}
              disabled={!utr.trim() || submit.isPending}
              onClick={() => submit.mutate()}
              className="flex-1 bg-[#E11D48] hover:bg-[#F43F5E] py-2 rounded text-sm font-semibold disabled:opacity-50"
            >
              {submit.isPending ? "Submitting…" : "Submit"}
            </button>
            <button onClick={() => { setOpen(false); setUtr(""); setNote(""); }} className="text-xs text-zinc-500 hover:text-white px-3">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
