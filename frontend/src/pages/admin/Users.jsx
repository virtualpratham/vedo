import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { toast } from "sonner";
import { UserPlus, X, Trash } from "@phosphor-icons/react";

export default function AdminUsers({ role, title, description }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newStaff, setNewStaff] = useState({ email: "", name: "", studio_id: "" });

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
  const removeUser = useMutation({
    mutationFn: async (user_id) => api.delete(`/users/${user_id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success("Removed"); },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to delete"),
  });
  const addStaff = useMutation({
    mutationFn: async () => api.post("/staff", newStaff),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success(res.data.existing ? "User promoted to staff" : "Staff invited — they can sign in now with Google");
      setShowAdd(false);
      setNewStaff({ email: "", name: "", studio_id: "" });
    },
    onError: (e) => toast.error(e.response?.data?.detail || "Failed to add staff"),
  });

  const filtered = users.filter((u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  const studioMap = Object.fromEntries(studios.map((s) => [s.studio_id, s]));

  // For artist rows, also fetch studios list to show location names
  const { data: allStudios = [] } = useQuery({
    queryKey: ["studios-all"], queryFn: async () => (await api.get("/studios")).data,
    enabled: role === "artist",
  });
  const artistStudioMap = Object.fromEntries(allStudios.map((s) => [s.studio_id, s]));

  return (
    <div className="p-6 lg:p-12">
      <header className="mb-8 flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.3em] uppercase text-[#E11D48] mb-3">Team</div>
          <h1 className="font-display font-black text-4xl tracking-tighter">{title}</h1>
          {description && <p className="text-zinc-500 mt-2 max-w-2xl">{description}</p>}
        </div>
        {role === "staff" && (
          <button data-testid="add-staff-btn" onClick={() => setShowAdd(!showAdd)} className="bg-[#E11D48] hover:bg-[#F43F5E] px-5 py-2.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95">
            {showAdd ? <X weight="bold" size={16} /> : <UserPlus weight="bold" size={16} />}
            {showAdd ? "Cancel" : "Add staff"}
          </button>
        )}
      </header>

      {showAdd && role === "staff" && (
        <div className="border border-white/10 rounded-lg p-6 bg-[#0F0F14] mb-8 max-w-3xl">
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48] mb-4">Invite a new engineer</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Name">
              <input data-testid="new-staff-name" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} placeholder="Full name" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Google email">
              <input data-testid="new-staff-email" type="email" value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} placeholder="engineer@vedo.in" className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />
            </Field>
            <Field label="Assign to studio">
              <select data-testid="new-staff-studio" value={newStaff.studio_id} onChange={(e) => setNewStaff({ ...newStaff, studio_id: e.target.value })} className="w-full bg-[#05050A] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none">
                <option value="">— No studio yet —</option>
                {studios.map((s) => <option key={s.studio_id} value={s.studio_id}>{s.name} · {s.location}</option>)}
              </select>
            </Field>
          </div>
          <p className="text-xs text-zinc-500 mt-4">The engineer will sign in with Google using this exact email. On first login they'll land straight in the assigned studio.</p>
          <div className="flex gap-3 mt-4">
            <button data-testid="save-staff" disabled={!newStaff.name || !newStaff.email || addStaff.isPending} onClick={() => addStaff.mutate()} className="bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-50 px-6 py-2.5 rounded-md text-sm font-semibold">
              {addStaff.isPending ? "Adding…" : "Send invite"}
            </button>
            <button onClick={() => setShowAdd(false)} className="text-zinc-500 hover:text-white px-4 py-2.5 text-sm">Cancel</button>
          </div>
        </div>
      )}

      <input data-testid={`search-${role}`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className="mb-6 w-full max-w-md bg-[#0F0F14] border border-white/10 rounded-md px-4 py-2.5 text-sm focus:border-[#E11D48] focus:outline-none" />

      <div className="border border-white/10 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5 text-xs font-bold uppercase tracking-widest text-zinc-500">
            <tr>
              <th className="text-left px-5 py-3">Name</th>
              <th className="text-left px-5 py-3">Email</th>
              <th className="text-left px-5 py-3">Role</th>
              {role === "staff" && <th className="text-left px-5 py-3">Studio</th>}
              {role === "artist" && <th className="text-left px-5 py-3">Studios worked at</th>}
              <th className="text-right px-5 py-3">{role === "staff" ? "Actions" : "Change role"}</th>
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
                  {u.invited && !u.picture && <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">Invited</span>}
                </td>
                <td className="px-5 py-3 text-zinc-400">{u.email}</td>
                <td className="px-5 py-3">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded ${u.role === "owner" ? "bg-[#E11D48]/20 text-[#F43F5E]" : u.role === "staff" ? "bg-blue-500/20 text-blue-300" : "bg-white/10 text-zinc-300"}`}>{u.role}</span>
                </td>
                {role === "staff" && (
                  <td className="px-5 py-3">
                    <select data-testid={`studio-${u.user_id}`} value={u.studio_id || ""} onChange={(e) => setStudio.mutate({ user_id: u.user_id, studio_id: e.target.value })} className="bg-[#0F0F14] border border-white/10 rounded px-2 py-1 text-xs min-w-[180px]">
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
                {role === "artist" && (
                  <td className="px-5 py-3">
                    {(u.studios_used || []).length === 0 ? (
                      <span className="text-xs text-zinc-500">— No projects yet —</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {(u.studios_used || []).map((sid) => (
                          <span key={sid} data-testid={`artist-studio-${u.user_id}-${sid}`} className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded bg-[#E11D48]/10 text-[#F43F5E]">
                            {artistStudioMap[sid]?.location || sid}
                          </span>
                        ))}
                        {u.project_count > 0 && (
                          <span className="text-[10px] font-mono-jb text-zinc-500 self-center ml-1">· {u.project_count} project{u.project_count === 1 ? "" : "s"}</span>
                        )}
                      </div>
                    )}
                  </td>
                )}
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center gap-2 justify-end">
                    <select data-testid={`role-${u.user_id}`} value={u.role} onChange={(e) => setRole.mutate({ user_id: u.user_id, role: e.target.value })} className="bg-[#0F0F14] border border-white/10 rounded px-2 py-1 text-xs">
                      <option value="artist">artist</option>
                      <option value="staff">staff</option>
                      <option value="owner">owner</option>
                    </select>
                    {(role === "staff" || role === "artist") && (
                      <button data-testid={`del-user-${u.user_id}`} onClick={() => window.confirm(`Delete ${u.name}? This cannot be undone.`) && removeUser.mutate(u.user_id)} className="text-xs bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 w-7 h-7 rounded flex items-center justify-center" title="Delete user">
                        <Trash size={12} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={role === "staff" ? 5 : (role === "artist" ? 5 : 4)} className="px-5 py-12 text-center text-zinc-500 text-sm">No users found.</td></tr>
            )}
          </tbody>
        </table>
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
