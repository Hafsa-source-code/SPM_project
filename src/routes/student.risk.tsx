import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { AlertTriangle, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/student/risk")({
  component: StudentRisk,
});

function StudentRisk() {
  const { profile } = useAuth();
  const q = useQuery({
    queryKey: ["student-risk", profile?.id],
    enabled: !!profile,
    queryFn: async () => {
      const { data } = await supabase
        .from("risk_predictions")
        .select("*")
        .eq("student_id", profile!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const latest = q.data?.[0];
  const isAtRisk = latest && latest.risk_level !== "Low";

  const colorBg = (lvl?: string) =>
    lvl === "High" ? "bg-destructive/10 border-destructive/30" :
    lvl === "Medium" ? "bg-warning/10 border-warning/30" :
    "bg-success/10 border-success/30";

  const suggestionsFor = (factors: string[] = []) => {
    const out: string[] = [];
    if (factors.some((f) => f.toLowerCase().includes("attendance"))) out.push("Attend every upcoming class to recover attendance");
    if (factors.some((f) => f.toLowerCase().includes("assign"))) out.push("Submit all pending assignments before deadlines");
    if (factors.some((f) => f.toLowerCase().includes("quiz"))) out.push("Review weekly material and practice quiz questions");
    if (factors.some((f) => f.toLowerCase().includes("midterm"))) out.push("Schedule office hours with your instructor");
    if (out.length === 0) out.push("Keep up the consistent performance");
    return out;
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Academic Risk</h1>
        <p className="text-sm text-muted-foreground">AI-powered analysis based on your latest results</p>
      </div>

      {!latest ? (
        <Card className="p-6 text-center text-muted-foreground">
          No risk assessment available yet. Once your results are published, the predictor will analyze them.
        </Card>
      ) : (
        <>
          <Card className={`p-6 border-2 ${colorBg(latest.risk_level)}`}>
            <div className="flex items-start gap-4">
              {isAtRisk ? (
                <AlertTriangle className="h-10 w-10 text-warning shrink-0" />
              ) : (
                <ShieldCheck className="h-10 w-10 text-success shrink-0" />
              )}
              <div>
                <h2 className="text-xl font-bold">
                  Risk Level: <span className={
                    latest.risk_level === "High" ? "text-destructive" :
                    latest.risk_level === "Medium" ? "text-warning" : "text-success"
                  }>{latest.risk_level}</span>
                </h2>
                <p className="text-sm text-muted-foreground mt-1">Semester: {latest.semester}</p>
                <p className="text-sm mt-3">{latest.explanation}</p>
              </div>
            </div>
          </Card>

          {isAtRisk && (
            <>
              <Card className="p-5">
                <h3 className="font-semibold mb-3">Why you were flagged</h3>
                <ul className="space-y-1.5 text-sm">
                  {(latest.risk_factors ?? []).map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-warning mt-1">•</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-5">
                <h3 className="font-semibold mb-3">Improvement suggestions</h3>
                <ul className="space-y-1.5 text-sm">
                  {suggestionsFor(latest.risk_factors ?? []).map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-success mt-1">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
