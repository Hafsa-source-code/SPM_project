import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { riskFromResult } from "@/lib/risk";

export const Route = createFileRoute("/admin/approve")({
  component: ApproveResults,
});

function ApproveResults() {
  const qc = useQueryClient();
  const { profile } = useAuth();

  const draftsQ = useQuery({
    queryKey: ["admin-drafts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("results")
        .select("*, profiles!results_student_id_fkey(name, roll_number, department), courses(course_code, course_name, credit_hours)")
        .eq("status", "draft")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const approve = async (r: any) => {
    const { error } = await supabase
      .from("results")
      .update({ status: "published", approved_by_admin: true, approved_by: profile?.id })
      .eq("id", r.id);
    if (error) return toast.error(error.message);

    await supabase.from("audit_log").insert({
      actor_id: profile?.id, actor_name: profile?.name, action: "approve_result",
      entity: "results", entity_id: r.id,
      details: { student: r.profiles?.name, course: r.courses?.course_code, semester: r.semester },
    });

    // Update risk prediction
    const risk = riskFromResult(r);
    await supabase.from("risk_predictions").upsert({
      student_id: r.student_id, semester: r.semester,
      risk_level: risk.level, risk_factors: risk.factors, explanation: risk.explanation,
    }, { onConflict: "student_id,semester" });

    toast.success("Result approved & published");
    qc.invalidateQueries({ queryKey: ["admin-drafts"] });
  };

  const reject = async (r: any) => {
    const reason = prompt("Reason for rejection?") ?? "";
    const { error } = await supabase
      .from("results")
      .update({ rejection_reason: reason, approved_by_admin: false })
      .eq("id", r.id);
    if (error) return toast.error(error.message);
    await supabase.from("audit_log").insert({
      actor_id: profile?.id, actor_name: profile?.name, action: "reject_result",
      entity: "results", entity_id: r.id, details: { reason },
    });
    toast.success("Result rejected");
    qc.invalidateQueries({ queryKey: ["admin-drafts"] });
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold">Approve Results</h1>
        <p className="text-sm text-muted-foreground">Review draft submissions from teachers</p>
      </div>

      <Card className="p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
              <tr>
                <th className="py-2 pr-3">Student</th>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Semester</th>
                <th className="py-2 pr-3 text-center">Quiz</th>
                <th className="py-2 pr-3 text-center">Asgmt</th>
                <th className="py-2 pr-3 text-center">Mid</th>
                <th className="py-2 pr-3 text-center">Final</th>
                <th className="py-2 pr-3 text-center">Lab</th>
                <th className="py-2 pr-3 text-center">Att</th>
                <th className="py-2 pr-3 text-center">Total</th>
                <th className="py-2 pr-3 text-center">Grade</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {draftsQ.data?.map((r: any) => (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="py-2 pr-3">
                    <div className="font-medium">{r.profiles?.name}</div>
                    <div className="text-xs text-muted-foreground">{r.profiles?.roll_number}</div>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="font-mono">{r.courses?.course_code}</div>
                    <div className="text-xs text-muted-foreground">{r.courses?.course_name}</div>
                  </td>
                  <td className="py-2 pr-3">{r.semester}</td>
                  <td className="py-2 pr-3 text-center">{r.quiz}</td>
                  <td className="py-2 pr-3 text-center">{r.assignment}</td>
                  <td className="py-2 pr-3 text-center">{r.midterm}</td>
                  <td className="py-2 pr-3 text-center">{r.final_exam}</td>
                  <td className="py-2 pr-3 text-center">{r.lab}</td>
                  <td className="py-2 pr-3 text-center">{r.attendance}</td>
                  <td className="py-2 pr-3 text-center font-semibold">{r.total_marks}</td>
                  <td className="py-2 pr-3 text-center"><Badge variant="outline">{r.grade}</Badge></td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" className="text-success" onClick={() => approve(r)}>
                      <CheckCircle2 className="h-4 w-4 mr-1" />Approve
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => reject(r)}>
                      <XCircle className="h-4 w-4 mr-1" />Reject
                    </Button>
                  </td>
                </tr>
              ))}
              {!draftsQ.data?.length && (
                <tr><td colSpan={12} className="py-8 text-center text-muted-foreground">No pending submissions</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
