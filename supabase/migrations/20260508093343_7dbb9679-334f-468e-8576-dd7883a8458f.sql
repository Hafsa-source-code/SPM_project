
-- =========================
-- ENUMS
-- =========================
CREATE TYPE public.app_role AS ENUM ('admin', 'teacher', 'student');
CREATE TYPE public.result_status AS ENUM ('draft', 'published');
CREATE TYPE public.risk_level AS ENUM ('Low', 'Medium', 'High');

-- =========================
-- PROFILES
-- =========================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL DEFAULT '',
  roll_number text UNIQUE,
  department text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- =========================
-- USER ROLES (separate table — security)
-- =========================
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to avoid recursive RLS
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1
$$;

-- =========================
-- COURSES
-- =========================
CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code text UNIQUE NOT NULL,
  course_name text NOT NULL,
  credit_hours int NOT NULL DEFAULT 3,
  teacher_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- =========================
-- ENROLLMENTS
-- =========================
CREATE TABLE public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  semester text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, course_id, semester)
);
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

-- =========================
-- RESULTS
-- =========================
CREATE TABLE public.results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  semester text NOT NULL,
  quiz numeric(5,2) DEFAULT 0 CHECK (quiz >= 0 AND quiz <= 100),
  assignment numeric(5,2) DEFAULT 0 CHECK (assignment >= 0 AND assignment <= 100),
  midterm numeric(5,2) DEFAULT 0 CHECK (midterm >= 0 AND midterm <= 100),
  final_exam numeric(5,2) DEFAULT 0 CHECK (final_exam >= 0 AND final_exam <= 100),
  lab numeric(5,2) DEFAULT 0 CHECK (lab >= 0 AND lab <= 100),
  attendance numeric(5,2) DEFAULT 0 CHECK (attendance >= 0 AND attendance <= 100),
  total_marks numeric(5,2) DEFAULT 0,
  grade text DEFAULT 'F',
  status public.result_status NOT NULL DEFAULT 'draft',
  approved_by_admin boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES public.profiles(id),
  rejection_reason text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, course_id, semester)
);
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;

-- Compute total + grade trigger
CREATE OR REPLACE FUNCTION public.compute_result_total()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  total numeric(5,2);
BEGIN
  -- Weighted: quiz 10, assignment 10, midterm 20, final 40, lab 10, attendance 10
  total := COALESCE(NEW.quiz,0)*0.10
         + COALESCE(NEW.assignment,0)*0.10
         + COALESCE(NEW.midterm,0)*0.20
         + COALESCE(NEW.final_exam,0)*0.40
         + COALESCE(NEW.lab,0)*0.10
         + COALESCE(NEW.attendance,0)*0.10;
  NEW.total_marks := ROUND(total, 2);
  NEW.grade := CASE
    WHEN total >= 85 THEN 'A'
    WHEN total >= 75 THEN 'B+'
    WHEN total >= 65 THEN 'B'
    WHEN total >= 55 THEN 'C+'
    WHEN total >= 50 THEN 'C'
    WHEN total >= 40 THEN 'D'
    ELSE 'F'
  END;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_compute_result_total
BEFORE INSERT OR UPDATE ON public.results
FOR EACH ROW EXECUTE FUNCTION public.compute_result_total();

-- =========================
-- RISK PREDICTIONS
-- =========================
CREATE TABLE public.risk_predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  semester text NOT NULL,
  risk_level public.risk_level NOT NULL,
  risk_factors text[] NOT NULL DEFAULT '{}',
  explanation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(student_id, semester)
);
ALTER TABLE public.risk_predictions ENABLE ROW LEVEL SECURITY;

-- =========================
-- AUDIT LOG
-- =========================
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id),
  actor_name text,
  action text NOT NULL,
  entity text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- =========================
-- AUTO-CREATE PROFILE ON SIGNUP
-- =========================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, roll_number, department)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'roll_number',
    NEW.raw_user_meta_data->>'department'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Default role: student (admins/teachers assigned manually)
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'student'))
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================
-- RLS POLICIES
-- =========================

-- profiles
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Teachers view all profiles" ON public.profiles
  FOR SELECT USING (public.has_role(auth.uid(), 'teacher'));
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins update any profile" ON public.profiles
  FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert profile" ON public.profiles
  FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete profile" ON public.profiles
  FOR DELETE USING (public.has_role(auth.uid(), 'admin'));

-- user_roles
CREATE POLICY "Users view own role" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- courses
CREATE POLICY "Authenticated view courses" ON public.courses
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage courses" ON public.courses
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- enrollments
CREATE POLICY "Students view own enrollments" ON public.enrollments
  FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Teachers view course enrollments" ON public.enrollments
  FOR SELECT USING (
    EXISTS(SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
  );
CREATE POLICY "Admins manage enrollments" ON public.enrollments
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- results
CREATE POLICY "Students view own published results" ON public.results
  FOR SELECT USING (auth.uid() = student_id AND status = 'published');
CREATE POLICY "Teachers view course results" ON public.results
  FOR SELECT USING (
    EXISTS(SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
  );
CREATE POLICY "Teachers insert course results" ON public.results
  FOR INSERT WITH CHECK (
    EXISTS(SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
  );
CREATE POLICY "Teachers update course results" ON public.results
  FOR UPDATE USING (
    EXISTS(SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
  );
CREATE POLICY "Teachers delete draft course results" ON public.results
  FOR DELETE USING (
    status = 'draft' AND
    EXISTS(SELECT 1 FROM public.courses c WHERE c.id = course_id AND c.teacher_id = auth.uid())
  );
CREATE POLICY "Admins manage all results" ON public.results
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- risk_predictions
CREATE POLICY "Students view own risk" ON public.risk_predictions
  FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Teachers view risk for own course students" ON public.risk_predictions
  FOR SELECT USING (
    EXISTS(
      SELECT 1 FROM public.enrollments e
      JOIN public.courses c ON c.id = e.course_id
      WHERE e.student_id = risk_predictions.student_id
        AND c.teacher_id = auth.uid()
    )
  );
CREATE POLICY "Admins view all risk" ON public.risk_predictions
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Teachers and admins write risk" ON public.risk_predictions
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'teacher') OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "Teachers and admins update risk" ON public.risk_predictions
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'teacher') OR public.has_role(auth.uid(), 'admin')
  );

-- audit_log
CREATE POLICY "Admins view audit log" ON public.audit_log
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated insert audit log" ON public.audit_log
  FOR INSERT TO authenticated WITH CHECK (true);

-- =========================
-- SEED USERS via auth.users (with bcrypt password)
-- =========================
DO $$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  teacher_id uuid := '22222222-2222-2222-2222-222222222222';
  student_id uuid := '33333333-3333-3333-3333-333333333333';
  course_id uuid := '44444444-4444-4444-4444-444444444444';
BEGIN
  -- Admin
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = admin_id) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    VALUES (
      admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'admin@resultportal.com', crypt('Admin@123', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"System Admin","role":"admin"}'::jsonb,
      '', '', '', ''
    );
  END IF;

  -- Teacher
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = teacher_id) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    VALUES (
      teacher_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'teacher@example.com', crypt('Teacher@123', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Prof. Ahmed","role":"teacher","department":"Computer Science"}'::jsonb,
      '', '', '', ''
    );
  END IF;

  -- Student
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = student_id) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    )
    VALUES (
      student_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'student@example.com', crypt('Student@123', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Ali Raza","role":"student","roll_number":"BSEF23M501","department":"Computer Science"}'::jsonb,
      '', '', '', ''
    );
  END IF;

  -- Ensure profile + role rows exist (in case trigger didn't fire for any reason)
  INSERT INTO public.profiles (id, email, name) VALUES (admin_id, 'admin@resultportal.com', 'System Admin')
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
  INSERT INTO public.profiles (id, email, name, department) VALUES (teacher_id, 'teacher@example.com', 'Prof. Ahmed', 'Computer Science')
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, department = EXCLUDED.department;
  INSERT INTO public.profiles (id, email, name, roll_number, department) VALUES (student_id, 'student@example.com', 'Ali Raza', 'BSEF23M501', 'Computer Science')
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, roll_number = EXCLUDED.roll_number, department = EXCLUDED.department;

  INSERT INTO public.user_roles (user_id, role) VALUES (admin_id, 'admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (teacher_id, 'teacher') ON CONFLICT DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (student_id, 'student') ON CONFLICT DO NOTHING;

  -- Course
  INSERT INTO public.courses (id, course_code, course_name, credit_hours, teacher_id)
  VALUES (course_id, 'CS101', 'Programming Fundamentals', 3, teacher_id)
  ON CONFLICT (course_code) DO UPDATE SET teacher_id = EXCLUDED.teacher_id;

  -- Enrollment
  INSERT INTO public.enrollments (student_id, course_id, semester)
  VALUES (student_id, course_id, 'Fall 2024')
  ON CONFLICT DO NOTHING;
END $$;
