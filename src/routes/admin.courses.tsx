import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Trash2, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/courses")({
  component: ManageCourses,
});

function ManageCourses() {
  const qc = useQueryClient();
  const coursesQ = useQuery({
    queryKey: ["admin-courses"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*, teacher:profiles!courses_teacher_id_fkey(name, email)").order("course_code");
      return data ?? [];
    },
  });
  const teachersQ = useQuery({
    queryKey: ["teachers-list"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher");
      const ids = roles?.map((r) => r.user_id) ?? [];
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("id, name, email").in("id", ids);
      return data ?? [];
    },
  });

  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<any>(null);

  const remove = async (id: string) => {
    if (!confirm("Delete this course?")) return;
    const { error } = await supabase.from("courses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Course deleted");
    qc.invalidateQueries({ queryKey: ["admin-courses"] });
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courses</h1>
          <p className="text-sm text-muted-foreground">All courses and assigned teachers</p>
        </div>
        <Button onClick={() => { setEdit(null); setOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add course
        </Button>
      </div>

      <Card className="p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
              <tr>
                <th className="py-2 pr-4">Code</th>
                <th className="py-2 pr-4">Course Name</th>
                <th className="py-2 pr-4">Credits</th>
                <th className="py-2 pr-4">Teacher</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {coursesQ.data?.map((c: any) => (
                <tr key={c.id} className="border-b border-border/60">
                  <td className="py-2 pr-4 font-mono font-medium">{c.course_code}</td>
                  <td className="py-2 pr-4">{c.course_name}</td>
                  <td className="py-2 pr-4">{c.credit_hours}</td>
                  <td className="py-2 pr-4">{c.teacher?.name ?? <span className="text-muted-foreground">Unassigned</span>}</td>
                  <td className="py-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => { setEdit(c); setOpen(true); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => remove(c.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!coursesQ.data?.length && (
                <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No courses yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <CourseDialog
        open={open}
        setOpen={setOpen}
        existing={edit}
        teachers={teachersQ.data ?? []}
        onDone={() => qc.invalidateQueries({ queryKey: ["admin-courses"] })}
      />
    </div>
  );
}

function CourseDialog({ open, setOpen, existing, teachers, onDone }: any) {
  const [form, setForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  // initialize form when opening
  if (open && form === null) {
    setForm({
      course_code: existing?.course_code ?? "",
      course_name: existing?.course_name ?? "",
      credit_hours: existing?.credit_hours ?? 3,
      teacher_id: existing?.teacher_id ?? null,
    });
  }
  if (!open && form !== null) setForm(null);

  if (!form) return <Dialog open={open} onOpenChange={setOpen}><DialogContent /></Dialog>;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      course_code: form.course_code.trim(),
      course_name: form.course_name.trim(),
      credit_hours: Number(form.credit_hours),
      teacher_id: form.teacher_id || null,
    };
    const { error } = existing
      ? await supabase.from("courses").update(payload).eq("id", existing.id)
      : await supabase.from("courses").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(existing ? "Course updated" : "Course created");
    setOpen(false);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>{existing ? "Edit course" : "New course"}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Course code</Label><Input required value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} /></div>
            <div><Label>Credit hours</Label><Input required type="number" min={1} max={6} value={form.credit_hours} onChange={(e) => setForm({ ...form, credit_hours: e.target.value })} /></div>
          </div>
          <div><Label>Course name</Label><Input required value={form.course_name} onChange={(e) => setForm({ ...form, course_name: e.target.value })} /></div>
          <div>
            <Label>Assigned teacher</Label>
            <Select value={form.teacher_id ?? "none"} onValueChange={(v) => setForm({ ...form, teacher_id: v === "none" ? null : v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {teachers.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name} — {t.email}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
