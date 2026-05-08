import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, ClipboardEdit, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/teacher/dashboard")({
  component: TeacherDashboard,
});

function TeacherDashboard() {
  const { profile } = useAuth();

  const q = useQuery({
    queryKey: ["teacher-dash", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data: courses } = await supabase.from("courses").select("*").eq("teacher_id", profile!.id);
      const courseIds = (courses ?? []).map((c) => c.id);
      const [{ count: enrolled }, { count: drafts }] = await Promise.all([
        supabase.from("enrollments").select("*", { count: "exact", head: true }).in("course_id", courseIds.length ? courseIds : ["00000000-0000-0000-0000-000000000000"]),
        supabase.from("results").select("*", { count: "exact", head: true }).in("course_id", courseIds.length ? courseIds : ["00000000-0000-0000-0000-000000000000"]).eq("status", "draft"),
      ]);
      return { courses: courses ?? [], enrolled: enrolled ?? 0, drafts: drafts ?? 0 };
    },
  });

  return (
    <div className="space-y-6 max-w-7xl">
      <Card className="p-6" style={{ background: "var(--gradient-soft)" }}>
        <h1 className="text-2xl font-bold">Welcome, {profile?.name}</h1>
        <p className="text-muted-foreground mt-1">Here's a snapshot of your teaching workload.</p>
      </Card>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        <Stat icon={BookOpen} label="My Courses" value={q.data?.courses.length} />
        <Stat icon={Users} label="Enrolled Students" value={q.data?.enrolled} />
        <Stat icon={ClipboardEdit} label="Draft Results" value={q.data?.drafts} />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Assigned Courses</h2>
          <Link to="/teacher/courses" className="text-xs text-primary hover:underline flex items-center gap-1">
            View all <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {!q.data?.courses.length ? (
          <p className="text-sm text-muted-foreground py-6 text-center">You have no assigned courses yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {q.data.courses.map((c: any) => (
              <div key={c.id} className="border border-border rounded-lg p-4 hover:shadow-sm transition-shadow">
                <div className="font-mono text-sm text-primary">{c.course_code}</div>
                <div className="font-semibold mt-1">{c.course_name}</div>
                <div className="text-xs text-muted-foreground mt-1">{c.credit_hours} credits</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: any) {
  return (
    <Card className="p-5 flex items-center justify-between">
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="text-3xl font-bold mt-1">{value ?? "—"}</div>
      </div>
      <Icon className="h-8 w-8 text-primary" />
    </Card>
  );
}
