export interface RiskInput {
  avg_quiz: number;
  avg_assignment: number;
  midterm: number;
  attendance: number;
  missing_assessments: number;
}

export type RiskLevel = "Low" | "Medium" | "High";

export interface RiskOutput {
  level: RiskLevel;
  factors: string[];
  explanation: string;
  suggestions: string[];
}

export function predictRisk(i: RiskInput): RiskOutput {
  const factors: string[] = [];
  const suggestions: string[] = [];
  let level: RiskLevel = "Low";

  if (i.midterm < 40) factors.push(`Midterm score very low (${i.midterm.toFixed(0)})`);
  if (i.attendance < 50) factors.push(`Attendance critically low (${i.attendance.toFixed(0)}%)`);
  if (i.missing_assessments >= 2) factors.push(`Missing ${i.missing_assessments} assessments`);

  if (i.midterm < 40 || i.attendance < 50 || i.missing_assessments >= 2) {
    level = "High";
  } else {
    if (i.midterm < 55) factors.push(`Midterm below average (${i.midterm.toFixed(0)})`);
    if (i.attendance < 70) factors.push(`Attendance below 70% (${i.attendance.toFixed(0)}%)`);
    if (i.avg_quiz < 50) factors.push(`Quiz average below 50 (${i.avg_quiz.toFixed(0)})`);
    if (i.avg_assignment < 50) factors.push(`Assignment average below 50 (${i.avg_assignment.toFixed(0)})`);
    if (i.midterm < 55 || i.attendance < 70 || i.avg_quiz < 50 || i.avg_assignment < 50) {
      level = "Medium";
    }
  }

  if (level !== "Low") {
    if (i.attendance < 70) suggestions.push("Attend all upcoming classes and recover attendance");
    if (i.avg_assignment < 60) suggestions.push("Submit pending assignments before the deadline");
    if (i.avg_quiz < 60) suggestions.push("Review weekly material and practice quiz questions");
    if (i.midterm < 55) suggestions.push("Schedule extra help sessions with the instructor");
    if (suggestions.length === 0) suggestions.push("Consult your teacher for a personalized plan");
  } else {
    suggestions.push("Keep up the consistent performance");
  }

  const explanation = factors.length
    ? `Flagged due to: ${factors.join("; ")}.`
    : "All key metrics look healthy.";

  return { level, factors, explanation, suggestions };
}

export function riskFromResult(r: {
  quiz: number;
  assignment: number;
  midterm: number;
  attendance: number;
  final_exam: number;
  lab: number;
}): RiskOutput {
  const missing = [r.quiz, r.assignment, r.midterm, r.lab].filter((v) => !v || v <= 0).length;
  return predictRisk({
    avg_quiz: r.quiz ?? 0,
    avg_assignment: r.assignment ?? 0,
    midterm: r.midterm ?? 0,
    attendance: r.attendance ?? 0,
    missing_assessments: missing,
  });
}

export function calcGPA(grade: string): number {
  const map: Record<string, number> = {
    A: 4.0, "B+": 3.5, B: 3.0, "C+": 2.5, C: 2.0, D: 1.0, F: 0,
  };
  return map[grade] ?? 0;
}
