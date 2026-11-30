-- Allow asynchronous feedback after class; preserve student ownership and role checks.
BEGIN;
DROP POLICY IF EXISTS feedback_insert_student ON public.feedback_messages;
CREATE POLICY feedback_insert_student ON public.feedback_messages
FOR INSERT TO authenticated WITH CHECK (
  student_id=(SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM public.profiles p
              WHERE p.id=(SELECT auth.uid()) AND p.role='student')
  AND EXISTS (SELECT 1 FROM public.class_sessions s
              WHERE s.id=feedback_messages.session_id AND s.status IN ('open','closed'))
);
COMMIT;
