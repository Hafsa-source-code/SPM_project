import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Trash2, Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AppRole } from "@/lib/auth";

export const Route = createFileRoute("/admin/users")({
  component: ManageUsers,
});

function ManageUsers() {
  const qc = useQueryClient();
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const usersQ = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data: profiles } = await supabase.from("profiles").select("*").order("name");
      const { data: roles } = await supabase.from("user_roles").select("user_id, role");
      const map = new Map(roles?.map((r) => [r.user_id, r.role as AppRole]) ?? []);
      return (profiles ?? []).map((p) => ({ ...p, role: map.get(p.id) ?? null }));
    },
  });

  const filtered = (usersQ.data ?? []).filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    const s = search.toLowerCase();
    return !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || (u.roll_number ?? "").toLowerCase().includes(s);
  });

  const removeUser = async (id: string) => {
    if (!confirm("Delete this user? This cannot be undone.")) return;
    // Delete from profiles only (cannot delete auth via client). Prevent re-login by removing role.
    const { error: rerr } = await supabase.from("user_roles").delete().eq("user_id", id);
    if (rerr) return toast.error(rerr.message);
    toast.success("User access removed");
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Manage Users</h1>
          <p className="text-sm text-muted-foreground">All users across the institution</p>
        </div>
        <AddUserDialog open={open} setOpen={setOpen} onDone={() => qc.invalidateQueries({ queryKey: ["admin-users"] })} />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search name, email, roll #" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="teacher">Teacher</SelectItem>
              <SelectItem value="student">Student</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Roll #</th>
                <th className="py-2 pr-4">Department</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-border/60">
                  <td className="py-2 pr-4 font-medium">{u.name}</td>
                  <td className="py-2 pr-4 text-muted-foreground">{u.email}</td>
                  <td className="py-2 pr-4">{u.roll_number ?? "—"}</td>
                  <td className="py-2 pr-4">{u.department ?? "—"}</td>
                  <td className="py-2 pr-4"><RoleBadge role={u.role} /></td>
                  <td className="py-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => removeUser(u.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No users found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function RoleBadge({ role }: { role: AppRole | null }) {
  if (!role) return <Badge variant="outline">—</Badge>;
  const map: Record<AppRole, string> = {
    admin: "bg-primary/10 text-primary",
    teacher: "bg-success/10 text-success",
    student: "bg-warning/10 text-warning",
  };
  return <span className={`text-xs px-2 py-0.5 rounded font-medium ${map[role]}`}>{role}</span>;
}

function AddUserDialog({ open, setOpen, onDone }: any) {
  const [form, setForm] = useState({ email: "", password: "", name: "", role: "student" as AppRole, roll_number: "", department: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: { name: form.name, role: form.role, roll_number: form.roll_number || null, department: form.department || null },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("User created");
    setOpen(false);
    setForm({ email: "", password: "", name: "", role: "student", roll_number: "", department: "" });
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" /> Add user</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create new user</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Name</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Email</Label><Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label>Password</Label><Input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <div>
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AppRole })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Roll # (student)</Label><Input value={form.roll_number} onChange={(e) => setForm({ ...form, roll_number: e.target.value })} /></div>
            <div><Label>Department</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
