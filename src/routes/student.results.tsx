import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { calcGPA } from "@/lib/risk";
import jsPDF from "jspdf";

export const Route = createFileRoute("/student/results")({
  component: StudentResults,
});

function StudentResults() {
  const { profile } = useAuth();
  const [semester, setSemester] = useState<string>("all");

  const q = useQuery({
    queryKey: ["student-results", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data } = await supabase
        .from("results")
        .select("*, courses(course_code, course_name, credit_hours)")
        .eq("student_id", profile!.id)
        .eq("status", "published")
        .order("semester");
      return data ?? [];
    },
  });

  const semesters = useMemo(() => [...new Set((q.data ?? []).map((r: any) => r.semester))], [q.data]);
  const filtered = (q.data ?? []).filter((r: any) => semester === "all" || r.semester === semester);

  let totalPoints = 0, totalCreds = 0;
  for (const r of filtered as any[]) {
    const c = r.courses?.credit_hours ?? 0;
    totalPoints += calcGPA(r.grade) * c;
    totalCreds += c;
  }
  const gpa = totalCreds ? +(totalPoints / totalCreds).toFixed(2) : 0;

  const downloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18); doc.text("Academic Result Card", 14, 20);
    doc.setFontSize(10);
    doc.text(`Name: ${profile?.name}`, 14, 32);
    doc.text(`Roll #: ${profile?.roll_number ?? ""}`, 14, 38);
    doc.text(`Department: ${profile?.department ?? ""}`, 14, 44);
    doc.text(`Semester: ${semester === "all" ? "All semesters" : semester}`, 14, 50);

    doc.setFontSize(11);
    let y = 64;
    doc.text("Code", 14, y); doc.text("Course", 40, y); doc.text("Cr", 110, y);
    doc.text("Total", 130, y); doc.text("Grade", 160, y);
    doc.line(14, y + 1, 195, y + 1); y += 8;
    doc.setFontSize(10);
    for (const r of filtered as any[]) {
      doc.text(String(r.courses?.course_code ?? ""), 14, y);
      doc.text(String(r.courses?.course_name ?? "").slice(0, 32), 40, y);
      doc.text(String(r.courses?.credit_hours ?? ""), 110, y);
      doc.text(String(r.total_marks ?? ""), 130, y);
      doc.text(String(r.grade ?? ""), 160, y);
      y += 7; if (y > 270) { doc.addPage(); y = 20; }
    }
    y += 5; doc.setFontSize(12); doc.text(`GPA: ${gpa.toFixed(2)} / 4.00`, 14, y);
    doc.save(`${profile?.roll_number ?? "result"}-${semester}.pdf`);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">My Results</h1>
          <p className="text-sm text-muted-foreground">Only published results are shown.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={semester} onValueChange={setSemester}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All semesters</SelectItem>
              {semesters.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={downloadPdf} disabled={!filtered.length}>
            <Download className="h-4 w-4 mr-1" /> Download PDF
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
              <tr>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Cr</th>
                <th className="py-2 pr-2 text-center">Quiz</th>
                <th className="py-2 pr-2 text-center">Asgn</th>
                <th className="py-2 pr-2 text-center">Mid</th>
                <th className="py-2 pr-2 text-center">Final</th>
                <th className="py-2 pr-2 text-center">Lab</th>
                <th className="py-2 pr-2 text-center">Att</th>
                <th className="py-2 pr-2 text-center">Total</th>
                <th className="py-2 text-center">Grade</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r: any) => (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="py-2 pr-3 font-mono">{r.courses?.course_code}</td>
                  <td className="py-2 pr-3">{r.courses?.course_name}</td>
                  <td className="py-2 pr-3">{r.courses?.credit_hours}</td>
                  <td className="py-2 pr-2 text-center">{r.quiz}</td>
                  <td className="py-2 pr-2 text-center">{r.assignment}</td>
                  <td className="py-2 pr-2 text-center">{r.midterm}</td>
                  <td className="py-2 pr-2 text-center">{r.final_exam}</td>
                  <td className="py-2 pr-2 text-center">{r.lab}</td>
                  <td className="py-2 pr-2 text-center">{r.attendance}</td>
                  <td className="py-2 pr-2 text-center font-semibold">{r.total_marks}</td>
                  <td className="py-2 text-center font-bold text-primary">{r.grade}</td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td colSpan={11} className="py-8 text-center text-muted-foreground">No results to show</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-end gap-4">
            <div className="text-sm text-muted-foreground">Semester GPA</div>
            <div className="text-2xl font-bold text-primary">{gpa.toFixed(2)}</div>
          </div>
        )}
      </Card>
    </div>
  );
}
