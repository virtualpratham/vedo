import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { toast } from "sonner";
import { ClockCountdown, CheckCircle, XCircle, CurrencyInr } from "@phosphor-icons/react";

export default function PendingPaymentsPanel({ compact = false }) {
  const qc = useQueryClient();
  const { data: items = [] } = useQuery({
    queryKey: ["payments-pending"],
    queryFn: async () => (await api.get("/payments/pending")).data,
    refetchInterval: 10000,
  });

  const confirm = useMutation({
    mutationFn: async (order_id) => api.patch(`/payments/${order_id}/confirm`),
    onSuccess: () => {
      toast.success("Payment confirmed");
      qc.invalidateQueries({ queryKey: ["payments-pending"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to confirm"),
  });

  const reject = useMutation({
    mutationFn: async (order_id) => api.delete(`/payments/${order_id}`),
    onSuccess: () => {
      toast.success("Payment rejected");
      qc.invalidateQueries({ queryKey: ["payments-pending"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to reject"),
  });

  return (
    <div className="border border-amber-500/20 rounded-lg bg-amber-500/5" data-testid="pending-payments-panel">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-amber-500/20">
        <ClockCountdown size={18} weight="fill" className="text-amber-400" />
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Pending UPI confirmations</div>
        <span className="ml-auto text-[10px] font-mono-jb text-amber-300/70">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-zinc-500">
          <CurrencyInr size={22} className="mx-auto text-amber-400/50 mb-2" weight="duotone" />
          No payments awaiting confirmation.
        </div>
      ) : (
        <div className="divide-y divide-white/5">
          {items.map((p) => (
            <div key={p.order_id} data-testid={`pending-pay-${p.order_id}`} className={`px-5 py-4 ${compact ? "" : "md:flex md:items-center md:gap-4"}`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-white/10 text-zinc-200">{p.phase}</span>
                  <span className="font-mono-jb text-xs text-zinc-500">{p.order_id}</span>
                </div>
                <div className="font-display font-bold text-base mt-1 truncate">{p.project_title || "Project"}</div>
                <div className="text-xs text-zinc-500 truncate">
                  {p.artist_name || p.submitted_by_name} · UTR <span className="font-mono-jb text-zinc-300">{p.utr}</span>
                  {p.note ? <> · {p.note}</> : null}
                </div>
              </div>
              <div className="flex items-center gap-3 mt-3 md:mt-0">
                <div className="font-mono-jb font-bold text-emerald-300 text-lg whitespace-nowrap">₹{((p.amount_paise || 0) / 100).toLocaleString()}</div>
                <button
                  data-testid={`pay-confirm-${p.order_id}`}
                  disabled={confirm.isPending}
                  onClick={() => confirm.mutate(p.order_id)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle size={12} weight="fill" /> Confirm
                </button>
                <button
                  data-testid={`pay-reject-${p.order_id}`}
                  disabled={reject.isPending}
                  onClick={() => reject.mutate(p.order_id)}
                  className="bg-white/5 hover:bg-red-500/20 hover:text-red-300 border border-white/10 text-xs uppercase tracking-wider px-3 py-1.5 rounded flex items-center gap-1.5 disabled:opacity-50"
                >
                  <XCircle size={12} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
