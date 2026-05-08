import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/teacher/courses")({
  component: MyCourses,
});

function MyCourses() {
  const { profile } = useAuth();
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const [semester, setSemester] = useState("Fall 2024");

  const coursesQ = useQuery({
    queryKey: ["my-courses", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("*").eq("teacher_id", profile!.id);
      return data ?? [];
    },
  });

  const enrollQ = useQuery({
    queryKey: ["enroll", openCourse, semester],
    enabled: !!openCourse,
    queryFn: async () => {
      const { data } = await supabase
        .from("enrollments")
        .select("*, profiles!enrollments_student_id_fkey(name, roll_number, email, department)")
        .eq("course_id", openCourse!)
        .eq("semester", semester);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold">My Courses</h1>
        <p className="text-sm text-muted-foreground">Click a course to view enrolled students.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {coursesQ.data?.map((c: any) => (
          <button
            key={c.id}
            onClick={() => setOpenCourse(c.id === openCourse ? null : c.id)}
            className={`text-left border rounded-lg p-4 transition-all ${openCourse === c.id ? "border-primary shadow-sm" : "border-border hover:border-primary/50"}`}
          >
            <div className="font-mono text-sm text-primary">{c.course_code}</div>
            <div className="font-semibold mt-1">{c.course_name}</div>
            <div className="text-xs text-muted-foreground mt-1">{c.credit_hours} credits</div>
          </button>
        ))}
        {!coursesQ.data?.length && <p className="text-sm text-muted-foreground">No assigned courses</p>}
      </div>

      {openCourse && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Enrolled Students</h2>
            <Select value={semester} onValueChange={setSemester}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Fall 2024">Fall 2024</SelectItem>
                <SelectItem value="Spring 2025">Spring 2025</SelectItem>
                <SelectItem value="Fall 2025">Fall 2025</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
                <tr><th className="py-2 pr-4">Roll #</th><th className="py-2 pr-4">Name</th><th className="py-2 pr-4">Email</th><th className="py-2">Department</th></tr>
              </thead>
              <tbody>
                {enrollQ.data?.map((e: any) => (
                  <tr key={e.id} className="border-b border-border/60">
                    <td className="py-2 pr-4 font-mono">{e.profiles?.roll_number}</td>
                    <td className="py-2 pr-4 font-medium">{e.profiles?.name}</td>
                    <td className="py-2 pr-4 text-muted-foreground">{e.profiles?.email}</td>
                    <td className="py-2">{e.profiles?.department}</td>
                  </tr>
                ))}
                {!enrollQ.data?.length && (
                  <tr><td colSpan={4} className="py-6 text-center text-muted-foreground">No enrollments for this semester</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
