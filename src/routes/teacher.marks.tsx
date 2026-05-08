import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useState, useEffect, useMemo, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import Papa from "papaparse";

export const Route = createFileRoute("/teacher/marks")({
  component: EnterMarks,
});

const SEMS = ["Fall 2024", "Spring 2025", "Fall 2025"];
const FIELDS = ["quiz", "assignment", "midterm", "final_exam", "lab", "attendance"] as const;
type Field = typeof FIELDS[number];

function gradeFor(total: number) {
  if (total >= 85) return "A";
  if (total >= 75) return "B+";
  if (total >= 65) return "B";
  if (total >= 55) return "C+";
  if (total >= 50) return "C";
  if (total >= 40) return "D";
  return "F";
}
function calcTotal(r: Record<Field, number>) {
  return +(r.quiz * 0.1 + r.assignment * 0.1 + r.midterm * 0.2 + r.final_exam * 0.4 + r.lab * 0.1 + r.attendance * 0.1).toFixed(2);
}

function EnterMarks() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [courseId, setCourseId] = useState<string>("");
  const [semester, setSemester] = useState("Fall 2024");
  const fileRef = useRef<HTMLInputElement>(null);

  const coursesQ = useQuery({
    queryKey: ["teacher-marks-courses", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").eq("teacher_id", profile!.id);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!courseId && coursesQ.data?.length) setCourseId(coursesQ.data[0].id);
  }, [coursesQ.data, courseId]);

  const dataQ = useQuery({
    queryKey: ["marks-data", courseId, semester],
    enabled: !!courseId,
    queryFn: async () => {
      const { data: enrolls } = await supabase
        .from("enrollments")
        .select("student_id, profiles!enrollments_student_id_fkey(name, roll_number)")
        .eq("course_id", courseId)
        .eq("semester", semester);
      const studentIds = (enrolls ?? []).map((e: any) => e.student_id);
      if (!studentIds.length) return { rows: [] as any[] };
      const { data: existing } = await supabase
        .from("results").select("*").eq("course_id", courseId).eq("semester", semester).in("student_id", studentIds);
      const exMap = new Map((existing ?? []).map((r) => [r.student_id, r]));
      const rows = (enrolls ?? []).map((e: any) => {
        const ex = exMap.get(e.student_id);
        return {
          student_id: e.student_id,
          name: e.profiles?.name,
          roll_number: e.profiles?.roll_number,
          quiz: Number(ex?.quiz ?? 0),
          assignment: Number(ex?.assignment ?? 0),
          midterm: Number(ex?.midterm ?? 0),
          final_exam: Number(ex?.final_exam ?? 0),
          lab: Number(ex?.lab ?? 0),
          attendance: Number(ex?.attendance ?? 0),
          status: ex?.status ?? "draft",
          existingId: ex?.id ?? null,
        };
      });
      return { rows };
    },
  });

  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { if (dataQ.data) setRows(dataQ.data.rows); }, [dataQ.data]);

  const updateRow = (idx: number, field: Field, value: string) => {
    let v = parseFloat(value); if (isNaN(v)) v = 0; v = Math.max(0, Math.min(100, v));
    setRows((rs) => rs.map((r, i) => i === idx ? { ...r, [field]: v } : r));
  };

  const save = async (status: "draft" | "submit") => {
    if (!profile || !courseId) return;
    const payload = rows.map((r) => ({
      student_id: r.student_id,
      course_id: courseId,
      semester,
      quiz: r.quiz, assignment: r.assignment, midterm: r.midterm,
      final_exam: r.final_exam, lab: r.lab, attendance: r.attendance,
      status: "draft" as const,
      created_by: profile.id,
      approved_by_admin: false,
    }));
    const { error } = await supabase.from("results").upsert(payload, { onConflict: "student_id,course_id,semester" });
    if (error) return toast.error(error.message);
    await supabase.from("audit_log").insert({
      actor_id: profile.id, actor_name: profile.name,
      action: status === "submit" ? "submit_marks_for_approval" : "save_marks_draft",
      entity: "results", details: { course_id: courseId, semester, count: rows.length },
    });
    toast.success(status === "submit" ? "Submitted for admin approval" : "Saved as draft");
    qc.invalidateQueries({ queryKey: ["marks-data", courseId, semester] });
  };

  const onCsv = (file: File) => {
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: (res) => {
        const map = new Map(rows.map((r) => [r.roll_number, r]));
        let updated = 0;
        for (const row of res.data as any[]) {
          const roll = (row.roll_number ?? row["Roll #"] ?? row.roll ?? "").toString().trim();
          const target = map.get(roll);
          if (!target) continue;
          for (const f of FIELDS) {
            if (row[f] != null && row[f] !== "") {
              const v = Math.max(0, Math.min(100, parseFloat(row[f]) || 0));
              target[f] = v;
            }
          }
          updated++;
        }
        setRows([...rows]);
        toast.success(`Updated ${updated} rows from CSV`);
      },
      error: (err) => toast.error("CSV parse error: " + err.message),
    });
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold">Enter Marks</h1>
        <p className="text-sm text-muted-foreground">Save as draft, then submit for admin approval to publish.</p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-3 mb-4">
          <Select value={courseId} onValueChange={setCourseId}>
            <SelectTrigger className="w-64"><SelectValue placeholder="Select course" /></SelectTrigger>
            <SelectContent>
              {coursesQ.data?.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.course_code} — {c.course_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={semester} onValueChange={setSemester}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>{SEMS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <div className="flex-1" />
          <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && onCsv(e.target.files[0])} />
          <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4 mr-1" />Bulk CSV</Button>
          <Button variant="outline" onClick={() => save("draft")}><Save className="h-4 w-4 mr-1" />Save draft</Button>
          <Button onClick={() => save("submit")}><Send className="h-4 w-4 mr-1" />Submit for approval</Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
              <tr>
                <th className="py-2 pr-3">Roll</th>
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-2 text-center w-16">Quiz</th>
                <th className="py-2 pr-2 text-center w-20">Assign.</th>
                <th className="py-2 pr-2 text-center w-16">Mid</th>
                <th className="py-2 pr-2 text-center w-16">Final</th>
                <th className="py-2 pr-2 text-center w-16">Lab</th>
                <th className="py-2 pr-2 text-center w-16">Att.</th>
                <th className="py-2 pr-2 text-center w-16">Total</th>
                <th className="py-2 pr-2 text-center w-14">Grade</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const total = calcTotal(r);
                return (
                  <tr key={r.student_id} className="border-b border-border/60">
                    <td className="py-1 pr-3 font-mono text-xs">{r.roll_number}</td>
                    <td className="py-1 pr-3 font-medium">{r.name}</td>
                    {FIELDS.map((f) => (
                      <td key={f} className="py-1 pr-1">
                        <Input type="number" min={0} max={100} step="0.5" value={r[f]} onChange={(e) => updateRow(idx, f, e.target.value)} className="h-8 text-center px-1" />
                      </td>
                    ))}
                    <td className="py-1 pr-2 text-center font-semibold">{total}</td>
                    <td className="py-1 pr-2 text-center">{gradeFor(total)}</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr><td colSpan={10} className="py-8 text-center text-muted-foreground">No enrolled students for this course/semester</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
