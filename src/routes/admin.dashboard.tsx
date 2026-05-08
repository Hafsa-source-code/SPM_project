import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Users, GraduationCap, BookOpen, AlertTriangle, ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/dashboard")({
  component: AdminDashboard,
});

function AdminDashboard() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [students, teachers, courses, atRisk, pending, audits] = await Promise.all([
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "student"),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher"),
        supabase.from("courses").select("*", { count: "exact", head: true }),
        supabase.from("risk_predictions").select("*", { count: "exact", head: true }).neq("risk_level", "Low"),
        supabase.from("results").select("id, semester, student_id, course_id, total_marks, grade, created_at, profiles!results_student_id_fkey(name, roll_number), courses(course_code, course_name)").eq("status", "draft").order("created_at", { ascending: false }).limit(10),
        supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(8),
      ]);
      return {
        students: students.count ?? 0,
        teachers: teachers.count ?? 0,
        courses: courses.count ?? 0,
        atRisk: atRisk.count ?? 0,
        pending: pending.data ?? [],
        audits: audits.data ?? [],
      };
    },
  });

  const s = stats.data;

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Overview of the institution</p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <StatCard icon={GraduationCap} label="Students" value={s?.students} color="text-primary" />
        <StatCard icon={Users} label="Teachers" value={s?.teachers} color="text-success" />
        <StatCard icon={BookOpen} label="Courses" value={s?.courses} color="text-warning" />
        <StatCard icon={AlertTriangle} label="At-Risk Students" value={s?.atRisk} color="text-destructive" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              <h2 className="font-semibold">Pending Approvals</h2>
            </div>
            <Link to="/admin/approve" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </div>
          {!s?.pending.length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No pending submissions.</p>
          ) : (
            <ul className="space-y-2">
              {s.pending.slice(0, 6).map((p: any) => (
                <li key={p.id} className="flex justify-between items-center p-2 rounded border border-border text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.profiles?.name} <span className="text-muted-foreground">({p.profiles?.roll_number})</span></div>
                    <div className="text-xs text-muted-foreground truncate">{p.courses?.course_code} — {p.semester}</div>
                  </div>
                  <Badge variant="outline">{p.grade}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold mb-4">Recent Activity</h2>
          {!s?.audits.length ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No activity yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {s.audits.map((a: any) => (
                <li key={a.id} className="flex justify-between items-start p-2 rounded border border-border">
                  <div className="min-w-0">
                    <div className="font-medium">{a.action}</div>
                    <div className="text-xs text-muted-foreground">by {a.actor_name ?? "system"}</div>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {new Date(a.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: any) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="text-3xl font-bold mt-1">{value ?? "—"}</div>
        </div>
        <Icon className={`h-8 w-8 ${color}`} />
      </div>
    </Card>
  );
}
