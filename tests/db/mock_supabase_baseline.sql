-- Postgres CI fixture ONLY: mimics the minimal subset of Supabase schema needed
-- for the ClassFlow v2 attendance migration and SQL acceptance suite.
-- Do NOT run in a real Supabase project; auth.users is a platform-owned table.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
GRANT USAGE ON SCHEMA public,auth TO authenticated;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  email text
);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK(role IN ('student','lecturer')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.class_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_name text NOT NULL,
  session_title text NOT NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','open','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL DEFAULT 'web' CHECK(method IN ('web','lecturer_manual')),
  UNIQUE(session_id,student_id)
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.profiles,public.class_sessions,public.attendance_records TO authenticated;
GRANT INSERT ON public.attendance_records TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;
CREATE POLICY profiles_read_own ON public.profiles FOR SELECT TO authenticated USING (id=(SELECT auth.uid()));
CREATE POLICY class_sessions_read ON public.class_sessions FOR SELECT TO authenticated USING(true);
CREATE POLICY attendance_read_own ON public.attendance_records FOR SELECT TO authenticated USING(student_id=(SELECT auth.uid()));
CREATE POLICY attendance_read_lecturer ON public.attendance_records FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer')
);
CREATE POLICY attendance_insert_student ON public.attendance_records FOR INSERT TO authenticated WITH CHECK(
 student_id=(SELECT auth.uid()) AND method='web'
);
INSERT INTO auth.users(id,email) VALUES
 ('11111111-1111-4111-8111-111111111111','student@classflow.test'),
 ('22222222-2222-4222-8222-222222222222','lecturer@classflow.test');
INSERT INTO public.profiles(id,role) VALUES
 ('11111111-1111-4111-8111-111111111111','student'),
 ('22222222-2222-4222-8222-222222222222','lecturer');