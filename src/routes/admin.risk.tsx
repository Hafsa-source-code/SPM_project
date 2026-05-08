import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download } from "lucide-react";
import { useState, useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

export const Route = createFileRoute("/admin/risk")({
  component: RiskReports,
});

const COLORS: Record<string, string> = {
  Low: "oklch(0.7 0.15 162)",
  Medium: "oklch(0.78 0.16 75)",
  High: "oklch(0.63 0.23 27)",
};

function RiskReports() {
  const [dept, setDept] = useState("all");
  const [semester, setSemester] = useState("all");
  const [level, setLevel] = useState("all");

  const dataQ = useQuery({
    queryKey: ["admin-risk"],
    queryFn: async () => {
      const { data } = await supabase
        .from("risk_predictions")
        .select("*, profiles!risk_predictions_student_id_fkey(name, roll_number, department, email)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    return (dataQ.data ?? []).filter((r: any) => {
      if (dept !== "all" && r.profiles?.department !== dept) return false;
      if (semester !== "all" && r.semester !== semester) return false;
      if (level !== "all" && r.risk_level !== level) return false;
      return true;
    });
  }, [dataQ.data, dept, semester, level]);

  const departments = [...new Set((dataQ.data ?? []).map((r: any) => r.profiles?.department).filter(Boolean))];
  const semesters = [...new Set((dataQ.data ?? []).map((r: any) => r.semester))];

  const chartData = ["Low", "Medium", "High"].map((lvl) => ({
    name: lvl, value: filtered.filter((r: any) => r.risk_level === lvl).length,
  }));

  const exportCsv = () => {
    const rows = [
      ["Name", "Roll", "Department", "Email", "Semester", "Risk Level", "Factors", "Explanation"],
      ...filtered.map((r: any) => [
        r.profiles?.name, r.profiles?.roll_number, r.profiles?.department, r.profiles?.email,
        r.semester, r.risk_level, (r.risk_factors ?? []).join("|"), r.explanation,
      ]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${(c ?? "").toString().replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `risk-report-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">AI Risk Reports</h1>
          <p className="text-sm text-muted-foreground">Students flagged by the at-risk predictor</p>
        </div>
        <Button onClick={exportCsv}><Download className="h-4 w-4 mr-1" />Export CSV</Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-1">
          <h2 className="font-semibold mb-3">Risk distribution</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={90} label>
                  {chartData.map((c) => <Cell key={c.name} fill={COLORS[c.name]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap gap-2 mb-4">
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => <SelectItem key={d as string} value={d as string}>{d as string}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={semester} onValueChange={setSemester}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Semester" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All semesters</SelectItem>
                {semesters.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Risk" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="High">High</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-muted-foreground text-xs uppercase">
                <tr>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3">Semester</th>
                  <th className="py-2 pr-3">Risk</th>
                  <th className="py-2 pr-3">Factors</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r: any) => (
                  <tr key={r.id} className="border-b border-border/60">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{r.profiles?.name}</div>
                      <div className="text-xs text-muted-foreground">{r.profiles?.roll_number}</div>
                    </td>
                    <td className="py-2 pr-3">{r.profiles?.department}</td>
                    <td className="py-2 pr-3">{r.semester}</td>
                    <td className="py-2 pr-3">
                      <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ background: COLORS[r.risk_level] + "22", color: COLORS[r.risk_level] }}>
                        {r.risk_level}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs text-muted-foreground">{r.risk_factors?.slice(0, 2).join("; ")}</td>
                  </tr>
                ))}
                {!filtered.length && (
                  <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No risk data yet. Approve some results first.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
