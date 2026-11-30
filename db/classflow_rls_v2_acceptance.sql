-- ClassFlow Ex2 | Current V2 RLS & database acceptance checks
-- Run the ENTIRE script once in Supabase SQL Editor, as the normal SQL Editor admin.
-- READ-ONLY EFFECT ON APPLICATION TABLES: all fixture INSERT/UPDATE actions are
-- deliberately rolled back by a caught exception inside a PL/pgSQL subtransaction.
-- Only a temporary, session-local results table remains. NO changes to RLS/policies.
--
-- Assumes existing ONE-CLASS demo schema: profiles, class_sessions,
-- attendance_records, feedback_messages, polls, poll_options, poll_votes.
-- Requires at least one test student and one lecturer in public.profiles.
-- DB-only role simulation DOES NOT replace tests using genuine Supabase JWTs.
-- Do not run against real classroom records without permission; fixtures use
-- separate random sessions and synthetic values and are rolled back.

DROP TABLE IF EXISTS pg_temp.classflow_rls_test_results;
CREATE TEMP TABLE classflow_rls_test_results (
  test_no integer,
  test_name text,
  result text,
  details text
) ON COMMIT PRESERVE ROWS;

DO $classflow$
DECLARE
  s uuid;
  teacher uuid;
  session_open uuid := gen_random_uuid();
  session_closed uuid := gen_random_uuid();
  poll_open uuid := gen_random_uuid();
  poll_closed uuid := gen_random_uuid();
  poll_other uuid := gen_random_uuid();
  poll_closed_session uuid := gen_random_uuid();
  poll_draft uuid := gen_random_uuid();
  option_open_a uuid := gen_random_uuid();
  option_open_b uuid := gen_random_uuid();
  option_closed uuid := gen_random_uuid();
  option_other uuid := gen_random_uuid();
  option_closed_session uuid := gen_random_uuid();
  v_results jsonb := '[]'::jsonb;
  outcome text;
  details text;
  found_rows integer;
BEGIN
  BEGIN  -- SANDBOX: the deliberate CF001 exception rolls back this entire block.
    SELECT id INTO s FROM public.profiles WHERE role = 'student'
      ORDER BY created_at NULLS LAST, id LIMIT 1;
    SELECT id INTO teacher FROM public.profiles WHERE role = 'lecturer'
      ORDER BY created_at NULLS LAST, id LIMIT 1;

    IF s IS NULL OR teacher IS NULL OR s = teacher THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'no', 0, 'name', 'Preconditions', 'status', 'INCONCLUSIVE',
        'details', 'Need a real student profile and a separate lecturer profile'));
      RAISE EXCEPTION 'intentionally discard temporary fixtures' USING ERRCODE = 'CF001';
    END IF;

    INSERT INTO public.class_sessions (id,course_name,session_title,starts_at,status)
    VALUES
      (session_open, 'CF-RLS-TEST', 'Synthetic OPEN session', now(), 'open'),
      (session_closed, 'CF-RLS-TEST', 'Synthetic CLOSED session', now(), 'closed');

    INSERT INTO public.polls (id,session_id,question,status)
    VALUES
      (poll_open, session_open, 'Synthetic open poll?', 'open'),
      (poll_closed, session_open, 'Synthetic closed poll?', 'closed'),
      (poll_other, session_open, 'Synthetic separate poll?', 'open'),
      (poll_closed_session, session_closed, 'Synthetic poll closed class?', 'open'),
      (poll_draft, session_open, 'Synthetic draft poll?', 'draft');

    INSERT INTO public.poll_options (id,poll_id,label,position)
    VALUES
      (option_open_a, poll_open, 'Yes', 1),
      (option_open_b, poll_open, 'No', 2),
      (option_closed, poll_closed, 'Yes', 1),
      (option_other, poll_other, 'Yes', 1),
      (option_closed_session, poll_closed_session, 'Yes', 1);

    -- A foreign-user fixture. Lecturer as stand-in for the second account;
    -- only testing row isolation, not real lecturer attendance semantics.
    INSERT INTO public.attendance_records (session_id,student_id,method)
    VALUES (session_open, teacher, 'lecturer_manual');
    INSERT INTO public.feedback_messages (session_id,student_id,content)
    VALUES (session_open, teacher, 'SYNTHETIC foreign-user message');
    INSERT INTO public.poll_votes (poll_id,option_id,student_id)
    VALUES (poll_open, option_open_b, teacher);

    -- Auth identity is set by SQL Editor before changing to the app DB role.
    PERFORM set_config('request.jwt.claim.sub', s::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
    IF current_user <> 'authenticated' OR auth.uid() IS DISTINCT FROM s THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'no', 0, 'name', 'Role simulation', 'status', 'INCONCLUSIVE',
        'details', 'Role or auth.uid() not set correctly'));
      RAISE EXCEPTION 'intentionally discard temporary fixtures' USING ERRCODE = 'CF001';
    END IF;

    -- 01: Attendance: direct insert denied (QR RPC required)
    BEGIN
      INSERT INTO public.attendance_records (session_id,student_id,method) VALUES (session_open,s,'web');
      outcome := 'FAIL'; details := 'Direct insert accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Direct insert blocked';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 1, 'name', 'Attendance: direct insert denied (QR RPC required)', 'status', outcome, 'details', details));

    -- 03: Attendance: forged student ID blocked
    BEGIN
      INSERT INTO public.attendance_records (session_id,student_id,method) VALUES (session_open,teacher,'web');
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 3, 'name', 'Attendance: forged student ID blocked', 'status', outcome, 'details', details));

    -- 04: Attendance: closed session check-in blocked
    BEGIN
      INSERT INTO public.attendance_records (session_id,student_id,method) VALUES (session_closed,s,'web');
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 4, 'name', 'Attendance: closed session check-in blocked', 'status', outcome, 'details', details));

    -- 05: Attendance: other user hidden
    BEGIN
      SELECT COUNT(*) INTO found_rows FROM public.attendance_records WHERE session_id=session_open AND student_id=teacher;
      IF found_rows = 0 THEN
        outcome := 'PASS'; details := 'Foreign-user rows are invisible';
      ELSE
        outcome := 'FAIL'; details := 'Foreign-user rows were readable';
      END IF;
    EXCEPTION WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'SELECT failed with SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 5, 'name', 'Attendance: other user hidden', 'status', outcome, 'details', details));

    -- 06: Feedback: valid message accepted
    BEGIN
      INSERT INTO public.feedback_messages (session_id,student_id,content) VALUES (session_open,s,'Synthetic message from student');
      outcome := 'PASS'; details := 'Allowed as expected';
    EXCEPTION WHEN OTHERS THEN
      outcome := 'FAIL'; details := 'Unexpected SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 6, 'name', 'Feedback: valid message accepted', 'status', outcome, 'details', details));

    -- 07: Feedback: blank message rejected
    BEGIN
      INSERT INTO public.feedback_messages (session_id,student_id,content) VALUES (session_open,s,'   ');
      outcome := 'FAIL'; details := 'Invalid/duplicate write was accepted';
    EXCEPTION WHEN check_violation THEN
      outcome := 'PASS'; details := 'Rejected with expected integrity constraint';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 7, 'name', 'Feedback: blank message rejected', 'status', outcome, 'details', details));

    -- 08: Feedback: closed session accepted
    BEGIN
      INSERT INTO public.feedback_messages (session_id,student_id,content) VALUES (session_closed,s,'Closed session message');
      outcome := 'PASS'; details := 'Closed-session message accepted';
    EXCEPTION WHEN OTHERS THEN
      outcome := 'FAIL'; details := 'Unexpected SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 8, 'name', 'Feedback: closed session accepted', 'status', outcome, 'details', details));

    -- 09: Feedback: other user hidden
    BEGIN
      SELECT COUNT(*) INTO found_rows FROM public.feedback_messages WHERE session_id=session_open AND student_id=teacher;
      IF found_rows = 0 THEN
        outcome := 'PASS'; details := 'Foreign-user rows are invisible';
      ELSE
        outcome := 'FAIL'; details := 'Foreign-user rows were readable';
      END IF;
    EXCEPTION WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'SELECT failed with SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 9, 'name', 'Feedback: other user hidden', 'status', outcome, 'details', details));

    -- 10: Polls: student cannot create poll
    BEGIN
      INSERT INTO public.polls (session_id,question,status) VALUES (session_open,'Unauthorized poll by student?','draft');
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 10, 'name', 'Polls: student cannot create poll', 'status', outcome, 'details', details));

    -- 11: Poll options: student cannot create choice
    BEGIN
      INSERT INTO public.poll_options (poll_id,label,position) VALUES (poll_draft,'Unauthorized choice',1);
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 11, 'name', 'Poll options: student cannot create choice', 'status', outcome, 'details', details));

    -- 12: Voting: valid open poll vote accepted
    BEGIN
      INSERT INTO public.poll_votes (poll_id,option_id,student_id) VALUES (poll_open,option_open_a,s);
      outcome := 'PASS'; details := 'Allowed as expected';
    EXCEPTION WHEN OTHERS THEN
      outcome := 'FAIL'; details := 'Unexpected SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 12, 'name', 'Voting: valid open poll vote accepted', 'status', outcome, 'details', details));

    -- 13: Voting: duplicate vote blocked
    BEGIN
      INSERT INTO public.poll_votes (poll_id,option_id,student_id) VALUES (poll_open,option_open_b,s);
      outcome := 'FAIL'; details := 'Invalid/duplicate write was accepted';
    EXCEPTION WHEN unique_violation THEN
      outcome := 'PASS'; details := 'Rejected with expected integrity constraint';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 13, 'name', 'Voting: duplicate vote blocked', 'status', outcome, 'details', details));

    -- 14: Voting: closed poll blocked
    BEGIN
      INSERT INTO public.poll_votes (poll_id,option_id,student_id) VALUES (poll_closed,option_closed,s);
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 14, 'name', 'Voting: closed poll blocked', 'status', outcome, 'details', details));

    -- 15: Voting: closed class session blocked
    BEGIN
      INSERT INTO public.poll_votes (poll_id,option_id,student_id) VALUES (poll_closed_session,option_closed_session,s);
      outcome := 'FAIL'; details := 'Forbidden write was accepted';
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'Rejected with SQLSTATE 42501 (RLS / privilege)';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 15, 'name', 'Voting: closed class session blocked', 'status', outcome, 'details', details));

    -- 16: Voting: wrong poll option rejected
    BEGIN
      INSERT INTO public.poll_votes (poll_id,option_id,student_id) VALUES (poll_other,option_open_a,s);
      outcome := 'FAIL'; details := 'Invalid/duplicate write was accepted';
    EXCEPTION WHEN foreign_key_violation THEN
      outcome := 'PASS'; details := 'Rejected with expected integrity constraint';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected rejection SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 16, 'name', 'Voting: wrong poll option rejected', 'status', outcome, 'details', details));

    -- 17: Voting: other user vote hidden
    BEGIN
      SELECT COUNT(*) INTO found_rows FROM public.poll_votes WHERE poll_id=poll_open AND student_id=teacher;
      IF found_rows = 0 THEN
        outcome := 'PASS'; details := 'Foreign-user rows are invisible';
      ELSE
        outcome := 'FAIL'; details := 'Foreign-user rows were readable';
      END IF;
    EXCEPTION WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'SELECT failed with SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 17, 'name', 'Voting: other user vote hidden', 'status', outcome, 'details', details));

    -- 18: Sessions: student cannot close class
    BEGIN
      UPDATE public.class_sessions SET status='closed' WHERE id=session_open;
      GET DIAGNOSTICS found_rows = ROW_COUNT;
      IF found_rows = 0 THEN
        outcome := 'PASS'; details := 'Student UPDATE affected 0 rows';
      ELSE
        outcome := 'FAIL'; details := 'Student changed session status';
      END IF;
    EXCEPTION WHEN insufficient_privilege THEN
      outcome := 'PASS'; details := 'UPDATE rejected by privilege/RLS';
    WHEN OTHERS THEN
      outcome := 'INCONCLUSIVE'; details := 'Unexpected UPDATE SQLSTATE ' || SQLSTATE;
    END;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'no', 18, 'name', 'Sessions: student cannot close class', 'status', outcome, 'details', details));


    -- 19: Oversize feedback blocked.
    BEGIN
      INSERT INTO public.feedback_messages(session_id,student_id,content) VALUES(session_open,s,repeat('x',1001));
      outcome:='FAIL'; details:='Oversize accepted';
    EXCEPTION WHEN check_violation THEN outcome:='PASS'; details:='Length constraint';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:=SQLSTATE; END;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('no',19,'name','Oversize feedback blocked','status',outcome,'details',details));
    BEGIN
      INSERT INTO public.feedback_messages(session_id,student_id,content) VALUES(session_closed,teacher,'Forged message');
      outcome:='FAIL'; details:='Forged identity accepted';
    EXCEPTION WHEN insufficient_privilege THEN outcome:='PASS'; details:='RLS rejected';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:=SQLSTATE; END;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('no',20,'name','Forged feedback blocked','status',outcome,'details',details));
    BEGIN
      INSERT INTO public.poll_votes(poll_id,option_id,student_id) VALUES(poll_open,option_open_a,teacher);
      outcome:='FAIL'; details:='Forged vote accepted';
    EXCEPTION WHEN insufficient_privilege THEN outcome:='PASS'; details:='RLS rejected';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:=SQLSTATE; END;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('no',21,'name','Forged vote blocked','status',outcome,'details',details));
    BEGIN
      UPDATE public.profiles SET role='lecturer' WHERE id=s;
      GET DIAGNOSTICS found_rows=ROW_COUNT;
      outcome:=CASE WHEN found_rows=0 THEN 'PASS' ELSE 'FAIL' END; details:='Rows updated: '||found_rows;
    EXCEPTION WHEN insufficient_privilege THEN outcome:='PASS'; details:='Role update denied';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:=SQLSTATE; END;
    v_results:=v_results||jsonb_build_array(jsonb_build_object('no',22,'name','Student cannot self-promote','status',outcome,'details',details));

    -- Always roll back every fixture and every write attempt in this block.
    RAISE EXCEPTION 'ClassFlow test fixtures rollback' USING ERRCODE = 'CF001';
  EXCEPTION
    WHEN SQLSTATE 'CF001' THEN
      NULL;  -- Expected: SQL side effects above have already been rolled back.
    WHEN OTHERS THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'no', 0, 'name', 'Setup / execution failure',
        'status', 'INCONCLUSIVE', 'details', 'SQLSTATE ' || SQLSTATE));
      -- PostgreSQL also rolls back all writes in the inner exception block.
  END;

  -- Outside the rolled-back sandbox: only temporary report rows are saved.
  INSERT INTO pg_temp.classflow_rls_test_results(test_no,test_name,result,details)
  SELECT (item->>'no')::integer, item->>'name', item->>'status', item->>'details'
  FROM jsonb_array_elements(v_results) AS item;
END;
$classflow$;

-- FINAL RESULT (last command): one row per test, with overall pass count.
SELECT
  test_no,
  test_name,
  result,
  details,
  COUNT(*) FILTER (WHERE result = 'PASS') OVER () AS passed,
  COUNT(*) FILTER (WHERE result = 'FAIL') OVER () AS failed,
  COUNT(*) FILTER (WHERE result = 'INCONCLUSIVE') OVER () AS inconclusive
FROM pg_temp.classflow_rls_test_results
ORDER BY test_no;