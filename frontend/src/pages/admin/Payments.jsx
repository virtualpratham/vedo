import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CurrencyInr } from "@phosphor-icons/react";
import PendingPaymentsPanel from "../../components/PendingPaymentsPanel";
import ConfirmDelete from "../../components/ConfirmDelete";

export default function AdminPayments() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: payments = [] } = useQuery({ queryKey: ["payments"], queryFn: async () => (await api.get("/payments")).data });

  const remove = useMutation({
    mutationFn: async (order_id) => api.delete(`/payments/${order_id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["payments-pending"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Payment deleted");
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Delete failed"),
  });

  const totals = payments.reduce((acc, p) => {
    if (p.status === "paid") acc.paid += p.amount_paise || 0;
    else acc.pending += p.amount_paise || 0;
    return acc;
  }, { paid: 0, pending: 0 });

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8">
        <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Ledger</div>
        <h1 className="font-display font-black text-4xl tracking-tighter">Payments</h1>
      </header>

      <div className="grid grid-cols-2 gap-px bg-white/10 mb-8 border border-white/10 rounded-lg overflow-hidden">
        <Stat label="Received" value={`₹${(totals.paid / 100).toLocaleString()}`} highlight />
        <Stat label="Pending / Created" value={`₹${(totals.pending / 100).toLocaleString()}`} />
      </div>

      <div className="mb-8">
        <PendingPaymentsPanel />
      </div>

      <div className="border border-white/10 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs font-bold uppercase tracking-widest text-zinc-500">
            <tr>
              <th className="text-left px-5 py-3">Order</th>
              <th className="text-left px-5 py-3">Project</th>
              <th className="text-left px-5 py-3">Artist</th>
              <th className="text-left px-5 py-3">Phase</th>
              <th className="text-right px-5 py-3">Amount</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">When</th>
              <th className="text-right px-5 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.order_id} data-testid={`pay-row-${p.order_id}`} className="border-t border-white/5 hover:bg-white/5">
                <td className="px-5 py-3 font-mono-jb text-xs text-zinc-400 cursor-pointer" onClick={() => navigate(`/project/${p.project_id}`)}>{p.order_id}</td>
                <td className="px-5 py-3 cursor-pointer" onClick={() => navigate(`/project/${p.project_id}`)}>{p.project_title}</td>
                <td className="px-5 py-3 text-zinc-400 cursor-pointer" onClick={() => navigate(`/project/${p.project_id}`)}>{p.artist_name}<div className="text-[10px] text-zinc-600">{p.artist_email}</div></td>
                <td className="px-5 py-3"><span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-white/10">{p.phase}</span></td>
                <td className="px-5 py-3 text-right font-mono-jb">₹{((p.amount_paise || 0) / 100).toLocaleString()}</td>
                <td className="px-5 py-3">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${p.status === "paid" ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>{p.status}</span>
                </td>
                <td className="px-5 py-3 text-zinc-500 text-xs">{p.paid_at ? new Date(p.paid_at).toLocaleString() : new Date(p.created_at).toLocaleString()}</td>
                <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex justify-end">
                    <ConfirmDelete testId={`del-pay-${p.order_id}`} onConfirm={() => remove.mutate(p.order_id)} />
                  </div>
                </td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-16 text-center text-zinc-500"><CurrencyInr size={32} className="mx-auto text-[#E11D48] mb-3" weight="duotone" />No payments yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-zinc-500 mt-3">
        Deleting a confirmed payment rolls back the amount from the project's paid ledger and adds an audit entry to its history. Use with care.
      </p>
    </div>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`p-6 ${highlight ? "bg-[#E11D48]/10" : "bg-[#0F0F14]"}`}>
      <div className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500 mb-2">{label}</div>
      <div className="font-display font-black text-3xl font-mono-jb">{value}</div>
    </div>
  );
}
