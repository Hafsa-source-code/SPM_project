## Online Student Result Portal with AI At-Risk Predictor

A production-ready university results portal with three roles (Admin, Teacher, Student), result approval workflow, and rule-based AI risk prediction.

### Tech & Backend
- TanStack Start + React + Tailwind + shadcn/ui (Lovable default stack)
- Lovable Cloud (Supabase) for DB, Auth, RLS
- Recharts for analytics
- Rule-based risk prediction implemented as a server function (no Python needed; same rules as spec)
- jsPDF for PDF result cards, PapaParse for CSV upload

### Database (with RLS)
- `profiles` (id, role, name, roll_number, department, email)
- `user_roles` (separate table, enum: admin/teacher/student) — prevents privilege escalation
- `courses` (code, name, credit_hours, teacher_id)
- `enrollments` (student_id, course_id, semester)
- `results` (all marks, computed total/grade, status draft/published, approved_by_admin)
- `risk_predictions` (student_id, semester, level, factors[], explanation)
- `audit_log` (actor, action, entity, timestamp)
- `has_role()` security definer function for RLS

### Seeded Data
- Admin: admin@resultportal.com / Admin@123
- Teacher: teacher@example.com / Teacher@123 (Prof. Ahmed)
- Student: student@example.com / Student@123 (Ali Raza, BSEF23M501)
- Course: CS101 Programming Fundamentals (3 cr)
- Enrollment: Ali Raza in CS101, Fall 2024

### Pages

**Auth**
- `/login` — gradient card, email+password, role-based redirect

**Admin** (`/admin/*`) with sidebar
- Dashboard — stat cards (students, teachers, courses, at-risk), pending approvals, activity log
- Manage Users — table, add/edit/delete modal, role filter
- Manage Courses — CRUD, assign teacher
- Approve Results — list drafts, approve/reject with reason
- AI Risk Reports — table + filters + CSV export + Recharts distribution
- Settings (basic profile)

**Teacher** (`/teacher/*`)
- Dashboard — welcome, assigned courses, quick stats
- My Courses — cards + enrolled students view
- Enter Marks — course/semester selector, editable table, auto total/grade, save draft / submit, CSV bulk upload
- At-Risk Students — flagged list with explanations & suggestions

**Student** (`/student/*`)
- Dashboard — name/roll, CGPA, risk badge, recent results
- View Results — semester selector, table, semester GPA, PDF download
- Academic Risk — warning card with factors and suggestions

### AI Risk Logic (server fn)
Runs on result publish and on teacher demand:
- High: midterm<40 OR attendance<50 OR missing≥2
- Medium: midterm<55 OR attendance<70 OR avg_quiz<50 OR avg_assignment<50
- Low: otherwise
Stores explanation + factor list in `risk_predictions`.

### Security
- RLS on every table; students see only own rows; teachers only assigned courses; admin all
- Roles in `user_roles` table, never on profiles
- All inputs zod-validated
- Audit logging on approvals and mark changes

### Design
- Primary blue #2563EB, success green #10B981, danger red, amber warning
- Inter font, white cards with subtle shadows, gradient login background
- Collapsible sidebar (shadcn), responsive tables, skeletons, sonner toasts
- All colors via semantic tokens in `src/styles.css` (oklch)

### Build Order
1. Enable Lovable Cloud
2. Create migration: tables, enums, RLS, has_role(), trigger to auto-create profile, seed data
3. Design system in `styles.css`
4. Auth context + login + role-based route guards (`_authenticated`, `_admin`, `_teacher`, `_student` layouts)
5. Shared sidebar layouts per role
6. Admin pages
7. Teacher pages (incl. CSV + mark entry)
8. Student pages (incl. PDF)
9. Risk prediction server function + integration
10. Polish: toasts, loading states, empty states

This is a large build — I'll ship it in one pass but the result will be substantial. Let me know if you'd like to scope down (e.g., skip CSV upload or PDF) for a faster first version, otherwise I'll proceed with the full spec.
