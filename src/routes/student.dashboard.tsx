import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { calcGPA } from "@/lib/risk";
import { ArrowRight, Trophy, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/student/dashboard")({
  component: StudentDashboard,
});

function StudentDashboard() {
  const { profile } = useAuth();

  const q = useQuery({
    queryKey: ["student-dash", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data: results } = await supabase
        .from("results")
        .select("*, courses(course_code, course_name, credit_hours)")
        .eq("student_id", profile!.id)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      const { data: risk } = await supabase
        .from("risk_predictions")
        .select("*")
        .eq("student_id", profile!.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Compute CGPA
      let totalPoints = 0, totalCreds = 0;
      for (const r of results ?? []) {
        const cr = r.courses?.credit_hours ?? 0;
        totalPoints += calcGPA(r.grade ?? "F") * cr;
        totalCreds += cr;
      }
      const cgpa = totalCreds ? +(totalPoints / totalCreds).toFixed(2) : 0;
      return { results: results ?? [], risk, cgpa };
    },
  });

  const colorFor = (lvl?: string) => lvl === "High" ? "destructive" : lvl === "Medium" ? "warning" : "success";

  return (
    <div className="space-y-6 max-w-6xl">
      <Card className="p-6" style={{ background: "var(--gradient-soft)" }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Welcome, {profile?.name}</h1>
            <p className="text-muted-foreground mt-1">
              Roll #: <span className="font-mono">{profile?.roll_number}</span>
              {profile?.department && <> · {profile.department}</>}
            </p>
          </div>
          {q.data?.risk && (
            <Badge
              className={`text-sm px-3 py-1 ${
                q.data.risk.risk_level === "High" ? "bg-destructive text-destructive-foreground" :
                q.data.risk.risk_level === "Medium" ? "bg-warning text-warning-foreground" :
                "bg-success text-success-foreground"
              }`}
            >
              <AlertTriangle className="h-3 w-3 mr-1" />
              {q.data.risk.risk_level} Risk
            </Badge>
          )}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-sm text-muted-foreground">Cumulative GPA</div>
              <div className="text-5xl font-bold mt-2 text-primary">{q.data?.cgpa ?? "—"}</div>
              <div className="text-xs text-muted-foreground mt-1">out of 4.00</div>
            </div>
            <Trophy className="h-10 w-10 text-warning" />
          </div>
        </Card>

        <Card className="p-6">
          <div className="text-sm text-muted-foreground">Published Courses</div>
          <div className="text-5xl font-bold mt-2">{q.data?.results.length ?? 0}</div>
          <Link to="/student/results" className="text-xs text-primary hover:underline flex items-center gap-1 mt-3">
            View all results <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="font-semibold mb-4">Recent Results</h2>
        {!q.data?.results.length ? (
          <p className="text-sm text-muted-foreground py-6 text-center">No published results yet.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {q.data.results.slice(0, 6).map((r: any) => (
              <div key={r.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
                <div className="min-w-0">
                  <div className="font-mono text-sm text-primary">{r.courses?.course_code}</div>
                  <div className="text-sm font-medium truncate">{r.courses?.course_name}</div>
                  <div className="text-xs text-muted-foreground">{r.semester}</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold">{r.grade}</div>
                  <div className="text-xs text-muted-foreground">{r.total_marks}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
