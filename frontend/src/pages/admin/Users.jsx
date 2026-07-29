import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";

export default function AdminUsers({ role, title, description }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const { data: users = [] } = useQuery({
    queryKey: ["users", role],
    queryFn: async () => (await api.get(role === "all" ? "/users" : `/users?role=${role}`)).data,
  });
  const { data: studios = [] } = useQuery({
    queryKey: ["studios"],
    queryFn: async () => (await api.get("/studios")).data,
    enabled: role === "staff",
  });

  const setRole = useMutation({
    mutationFn: async ({ user_id, role }) => api.patch(`/users/${user_id}/role`, { role }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success("Role updated"); },
  });
  const setStudio = useMutation({
    mutationFn: async ({ user_id, studio_id }) => api.patch(`/users/${user_id}/studio`, { studio_id: studio_id || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success("Studio assigned"); },
  });

  const filtered = users.filter((u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  const studioMap = Object.fromEntries(studios.map((s) => [s.studio_id, s]));

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8">
        <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Team</div>
        <h1 className="font-display font-black text-4xl tracking-tighter">{title}</h1>
        {description && <p className="text-zinc-500 mt-2 max-w-2xl">{description}</p>}
      </header>

      <input data-testid={`search-${role}`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className="mb-6 w-full max-w-md bg-[#0F0F14] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />

      <div className="border border-white/10 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs font-bold uppercase tracking-widest text-zinc-500">
            <tr>
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Email</th>
              <th className="text-left px-5 py-3">Role</th>
              {role === "staff" && <th className="text-left px-5 py-3">Studio</th>}
              <th className="text-right px-5 py-3">Change role</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.user_id} className="border-t border-white/5">
                <td className="px-5 py-3 flex items-center gap-3">
                  {u.picture ? (
                    <img src={u.picture} alt="" className="w-8 h-8 rounded-full" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold">{u.name?.[0]}</div>
                  )}
                  <span>{u.name}</span>
                </td>
                <td className="px-5 py-3 text-zinc-400">{u.email}</td>
                <td className="px-5 py-3">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${u.role === "owner" ? "bg-[#E11D48]/20 text-[#F43F5E]" : u.role === "staff" ? "bg-blue-500/20 text-blue-300" : "bg-white/10 text-zinc-300"}`}>{u.role}</span>
                </td>
                {role === "staff" && (
                  <td className="px-5 py-3">
                    <select data-testid={`studio-${u.user_id}`} defaultValue={u.studio_id || ""} onChange={(e) => setStudio.mutate({ user_id: u.user_id, studio_id: e.target.value })} className="bg-[#0F0F14] border border-white/10 rounded px-2 py-1 text-xs min-w-[180px]">
                      <option value="">— No studio (no access) —</option>
                      {studios.map((s) => (
                        <option key={s.studio_id} value={s.studio_id}>{s.name} · {s.location}</option>
                      ))}
                    </select>
                    {u.studio_id && studioMap[u.studio_id] && (
                      <div className="text-[10px] text-zinc-500 mt-1">Login unlocks all {studioMap[u.studio_id].name} projects.</div>
                    )}
                  </td>
                )}
                <td className="px-5 py-3 text-right">
                  <select data-testid={`role-${u.user_id}`} defaultValue={u.role} onChange={(e) => setRole.mutate({ user_id: u.user_id, role: e.target.value })} className="bg-[#0F0F14] border border-white/10 rounded px-2 py-1 text-xs">
                    <option value="artist">artist</option>
                    <option value="staff">staff</option>
                    <option value="owner">owner</option>
                  </select>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={role === "staff" ? 5 : 4} className="px-5 py-12 text-center text-zinc-500 text-sm">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
