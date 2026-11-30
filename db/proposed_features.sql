-- ClassFlow Ex2: proposed migration for a ONE-CLASS prototype.
-- REVIEW BEFORE APPLYING to Supabase: requires public.profiles(id,role)
-- and public.class_sessions(id,status) as already used by the app.
-- NOT applied by this PR. Run on a test project and verify RLS first.
BEGIN;
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  method text NOT NULL DEFAULT 'web' CHECK (method IN ('web','lecturer_manual')),
  UNIQUE (session_id,student_id)
);
CREATE TABLE IF NOT EXISTS public.feedback_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  question text NOT NULL CHECK (char_length(btrim(question)) BETWEEN 3 AND 300),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 120),
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 6),
  UNIQUE (poll_id,id),
  UNIQUE (poll_id,position)
);
CREATE TABLE IF NOT EXISTS public.poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (poll_id,student_id),
  CONSTRAINT vote_option_same_poll FOREIGN KEY (poll_id,option_id)
    REFERENCES public.poll_options(poll_id,id)
);
CREATE INDEX IF NOT EXISTS attendance_session_idx ON public.attendance_records(session_id);
CREATE INDEX IF NOT EXISTS feedback_session_idx ON public.feedback_messages(session_id,created_at);
CREATE INDEX IF NOT EXISTS polls_session_idx ON public.polls(session_id);
CREATE INDEX IF NOT EXISTS votes_poll_idx ON public.poll_votes(poll_id);

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.attendance_records,public.feedback_messages,
  public.polls,public.poll_options,public.poll_votes FROM anon;
GRANT SELECT,INSERT ON public.attendance_records,public.feedback_messages TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.polls TO authenticated;
GRANT SELECT,INSERT ON public.poll_options,public.poll_votes TO authenticated;

-- Role lookup assumes profiles allows an authenticated user to read their own row.
DROP POLICY IF EXISTS attendance_read_own ON public.attendance_records;
CREATE POLICY attendance_read_own ON public.attendance_records
FOR SELECT TO authenticated USING (student_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS attendance_read_lecturer ON public.attendance_records;
CREATE POLICY attendance_read_lecturer ON public.attendance_records
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles p
          WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer')
);
DROP POLICY IF EXISTS attendance_insert_student ON public.attendance_records;
CREATE POLICY attendance_insert_student ON public.attendance_records
FOR INSERT TO authenticated WITH CHECK (
  student_id=(SELECT auth.uid()) AND method='web'
  AND EXISTS (SELECT 1 FROM public.profiles p
              WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  AND EXISTS (SELECT 1 FROM public.class_sessions s
              WHERE s.id=session_id AND s.status='open')
);

DROP POLICY IF EXISTS feedback_read_own ON public.feedback_messages;
CREATE POLICY feedback_read_own ON public.feedback_messages
FOR SELECT TO authenticated USING (student_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS feedback_read_lecturer ON public.feedback_messages;
CREATE POLICY feedback_read_lecturer ON public.feedback_messages
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles p
          WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer')
);
DROP POLICY IF EXISTS feedback_insert_student ON public.feedback_messages;
CREATE POLICY feedback_insert_student ON public.feedback_messages
FOR INSERT TO authenticated WITH CHECK (
  student_id=(SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM public.profiles p
              WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  AND EXISTS (SELECT 1 FROM public.class_sessions s
              WHERE s.id=session_id AND s.status IN ('open','closed'))
);

DROP POLICY IF EXISTS polls_read ON public.polls;
CREATE POLICY polls_read ON public.polls FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS polls_lecturer_insert ON public.polls;
CREATE POLICY polls_lecturer_insert ON public.polls FOR INSERT TO authenticated
WITH CHECK (status='draft'
  AND EXISTS (SELECT 1 FROM public.profiles p
              WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));
DROP POLICY IF EXISTS polls_lecturer_update ON public.polls;
CREATE POLICY polls_lecturer_update ON public.polls FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles p
               WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'))
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p
                   WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));

DROP POLICY IF EXISTS poll_options_read ON public.poll_options;
CREATE POLICY poll_options_read ON public.poll_options
FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS poll_options_insert_lecturer ON public.poll_options;
CREATE POLICY poll_options_insert_lecturer ON public.poll_options
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles p
          WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer')
  AND EXISTS (SELECT 1 FROM public.polls q
              WHERE q.id=poll_id AND q.status='draft')
);

DROP POLICY IF EXISTS poll_votes_read_own ON public.poll_votes;
CREATE POLICY poll_votes_read_own ON public.poll_votes FOR SELECT TO authenticated
USING (student_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS poll_votes_read_lecturer ON public.poll_votes;
CREATE POLICY poll_votes_read_lecturer ON public.poll_votes FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles p
               WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));
DROP POLICY IF EXISTS poll_votes_insert_student ON public.poll_votes;
CREATE POLICY poll_votes_insert_student ON public.poll_votes
FOR INSERT TO authenticated WITH CHECK (
  student_id=(SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM public.profiles p
              WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  AND EXISTS (SELECT 1 FROM public.polls q
              JOIN public.class_sessions s ON s.id=q.session_id
              WHERE q.id=poll_id AND q.status='open' AND s.status='open')
);
COMMIT;

-- LIMITATIONS:
-- Lecturer's visibility currently covers all sessions: one-class demo only.
-- 2–6 poll options is enforced by proposed UI; atomic server RPC recommended.
-- Student ID is an Auth UUID; an authorized roster mapping is still needed.
-- Realtime publications are not altered here; manual Refresh is provided.
