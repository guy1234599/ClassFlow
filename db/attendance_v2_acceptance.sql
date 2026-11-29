-- ClassFlow v2 QR/GPS/confirmed-cap RLS acceptance tests.
-- Execute ONLY AFTER db/attendance_v2.sql applied, in TEST Supabase SQL Editor.
-- Uses a real test student and lecturer profile as identities, but SYNTHETIC class sessions.
-- Entire sandbox mutation is deliberately rolled back by CF001 exception.
-- NOT an end-to-end signed-JWT/HTTPS phone test; does not test real concurrency.
DROP TABLE IF EXISTS pg_temp.classflow_qr_test_results;
CREATE TEMP TABLE classflow_qr_test_results (
 test_no integer, test_name text, result text, details text
) ON COMMIT PRESERVE ROWS;
DO $classflow$
DECLARE
  s uuid; teacher uuid; sess uuid:=gen_random_uuid(); sess_zero uuid:=gen_random_uuid();
  token uuid:=gen_random_uuid(); token_zero uuid:=gen_random_uuid();
  r jsonb; events jsonb:='[]'::jsonb;
  outcome text; details text; n integer;
  request_id uuid;
BEGIN
 BEGIN -- Sandboxed all fixture modifications and all tested operations.
  SELECT id INTO s FROM public.profiles WHERE role='student' ORDER BY created_at NULLS LAST,id LIMIT 1;
  SELECT id INTO teacher FROM public.profiles WHERE role='lecturer' ORDER BY created_at NULLS LAST,id LIMIT 1;
  IF s IS NULL OR teacher IS NULL THEN
    events:=events||jsonb_build_array(jsonb_build_object('n',0,'t','Preconditions','r','INCONCLUSIVE','d','Need separate student and lecturer test profiles'));
    RAISE EXCEPTION 'ClassFlow rollback' USING ERRCODE='CF001';
  END IF;
  INSERT INTO public.class_sessions(id,course_name,session_title,starts_at,status)
  VALUES(sess,'CF-QR-V2','Synthetic open test',now(),'open'),
        (sess_zero,'CF-QR-V2','Synthetic zero-capacity test',now(),'open');
  INSERT INTO public.attendance_gates(session_id,confirmed_count,raw_detected_count,latitude,longitude,radius_m,max_accuracy_m,qr_token,qr_expires_at,updated_by)
  VALUES(sess,1,1,32.0,35.0,200,200,token,now()+interval '1 hour',teacher),
        (sess_zero,0,0,32.0,35.0,200,200,token_zero,now()+interval '1 hour',teacher);
  PERFORM set_config('request.jwt.claim.sub',s::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF current_user <> 'authenticated' OR auth.uid() IS DISTINCT FROM s THEN
    events:=events||jsonb_build_array(jsonb_build_object('n',0,'t','Role','r','INCONCLUSIVE','d','Student role simulation did not apply'));
    RAISE EXCEPTION 'ClassFlow rollback' USING ERRCODE='CF001';
  END IF;

  -- 01. Student direct insert must be denied now; old 18/18 SQL suite is obsolete.
  BEGIN
    INSERT INTO public.attendance_records(session_id,student_id,method) VALUES(sess,s,'web');
    outcome:='FAIL'; details:='Direct INSERT bypass succeeded';
  EXCEPTION WHEN insufficient_privilege THEN outcome:='PASS'; details:='Direct INSERT denied by grant/RLS';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='Unexpected SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',1,'t','Direct attendance INSERT denied','r',outcome,'d',details));

  -- 02. QR resolves to intended session while signed in as student.
  BEGIN
    r:=public.classflow_get_join_session(token);
    outcome:=CASE WHEN r->>'status'='ok' AND r->>'session_id'=sess::text THEN 'PASS' ELSE 'FAIL' END;
    details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',2,'t','Valid QR resolves session','r',outcome,'d',details));

  -- 03. Invalid QR cannot register.
  BEGIN
    r:=public.classflow_check_in_qr(gen_random_uuid(),32,35,25);
    outcome:=CASE WHEN r->>'status'='expired_or_invalid' THEN 'PASS' ELSE 'FAIL' END; details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',3,'t','Invalid QR rejected','r',outcome,'d',details));

  -- 04. GPS accuracy too poor.
  BEGIN
    r:=public.classflow_check_in_qr(token,32,35,300);
    outcome:=CASE WHEN r->>'status'='inaccurate_location' THEN 'PASS' ELSE 'FAIL' END; details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',4,'t','Bad reported GPS accuracy rejected','r',outcome,'d',details));

  -- 05. Student outside classroom radius.
  BEGIN
    r:=public.classflow_check_in_qr(token,33,35,20);
    outcome:=CASE WHEN r->>'status'='outside_location' THEN 'PASS' ELSE 'FAIL' END; details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',5,'t','Out-of-range GPS rejected','r',outcome,'d',details));

  -- 06. Zero-capacity gate stops first check-in.
  BEGIN
    r:=public.classflow_check_in_qr(token_zero,32,35,20);
    outcome:=CASE WHEN r->>'status'='capacity_full' THEN 'PASS' ELSE 'FAIL' END; details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',6,'t','Confirmed cap zero enforced','r',outcome,'d',details));

  -- 07. Valid QR/GPS below cap persists student attendance.
  BEGIN
    r:=public.classflow_check_in_qr(token,32,35,20);
    SELECT COUNT(*) INTO n FROM public.attendance_records WHERE session_id=sess AND student_id=s;
    outcome:=CASE WHEN r->>'status'='registered' AND n=1 THEN 'PASS' ELSE 'FAIL' END;
    details:=coalesce(r->>'status','NULL')||'; rows='||n;
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',7,'t','Valid QR/GPS registers once','r',outcome,'d',details));

  -- 08. Duplicate doesn't create second row.
  BEGIN
    r:=public.classflow_check_in_qr(token,32,35,20);
    SELECT COUNT(*) INTO n FROM public.attendance_records WHERE session_id=sess AND student_id=s;
    outcome:=CASE WHEN r->>'status'='already_registered' AND n=1 THEN 'PASS' ELSE 'FAIL' END;
    details:=coalesce(r->>'status','NULL')||'; rows='||n;
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',8,'t','Repeated QR registration idempotent','r',outcome,'d',details));

  -- 09. Student cannot update lecturer cap directly.
  BEGIN
    UPDATE public.attendance_gates SET confirmed_count=999 WHERE session_id=sess;
    GET DIAGNOSTICS n=ROW_COUNT;
    outcome:=CASE WHEN n=0 THEN 'PASS' ELSE 'FAIL' END; details:='Affected '||n||' rows';
  EXCEPTION WHEN insufficient_privilege THEN outcome:='PASS'; details:='No UPDATE grant';
    WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',9,'t','Student cannot change quota directly','r',outcome,'d',details));

  -- 10. Student cancel is audited and frees place.
  BEGIN
    r:=public.classflow_cancel_my_checkin(sess,'Test student cancellation');
    SELECT COUNT(*) INTO n FROM public.attendance_records WHERE session_id=sess AND student_id=s;
    outcome:=CASE WHEN r->>'status'='cancelled' AND n=0 THEN 'PASS' ELSE 'FAIL' END;
    details:=coalesce(r->>'status','NULL')||'; rows='||n;
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',10,'t','Student cancellation frees place','r',outcome,'d',details));

  -- 11. Correction request (not a direct attendance edit).
  BEGIN
    r:=public.classflow_student_request_correction(sess,true,'I attended the lecture');
    request_id:=(r->>'request_id')::uuid;
    outcome:=CASE WHEN r->>'status'='pending' AND request_id IS NOT NULL THEN 'PASS' ELSE 'FAIL' END;details:=r->>'status';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE';details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',11,'t','Student may request correction','r',outcome,'d',details));

  -- Switch within the sandbox to lecturer's existing authenticated identity.
  PERFORM set_config('request.jwt.claim.sub',teacher::text,true);
  -- 12. Lecturer can resolve correction, with audit and bound cap.
  BEGIN
    r:=public.classflow_lecturer_resolve_correction(request_id,true,'Lecturer confirmed attendance');
    SELECT COUNT(*) INTO n FROM public.attendance_records WHERE session_id=sess AND student_id=s;
    outcome:=CASE WHEN r->>'status'='approved' AND n=1 THEN 'PASS' ELSE 'FAIL' END;
    details:=coalesce(r->>'status','NULL')||'; rows='||n;
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',12,'t','Lecturer approves correction and records attendance','r',outcome,'d',details));

  -- 13. Lower cap beneath existing registrations does not delete people.
  BEGIN
    r:=public.classflow_set_attendance_gate(sess,0,1,32,35,200,200,'Photo count revised downward');
    SELECT COUNT(*) INTO n FROM public.attendance_records WHERE session_id=sess;
    outcome:=CASE WHEN (r->>'over_capacity')::boolean AND n=1 AND r->>'remaining'='0' THEN 'PASS' ELSE 'FAIL' END;
    details:='count='||n||'; over_capacity='||(r->>'over_capacity');
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',13,'t','Lowered cap keeps confirmed attendance','r',outcome,'d',details));

  -- 14. QR rotation invalidates prior code.
  BEGIN
    r:=public.classflow_rotate_attendance_qr(sess,10);
    outcome:=CASE WHEN r->>'token' IS NOT NULL AND r->>'token' <> token::text THEN 'PASS' ELSE 'FAIL' END;
    details:='New token issued';
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',14,'t','Lecturer QR rotation creates new token','r',outcome,'d',details));

  -- 15. Events recorded for check-in, cancel, and correction.
  BEGIN
    SELECT COUNT(*) INTO n FROM public.attendance_audit_events
      WHERE session_id=sess AND action IN ('check_in','cancel','lecturer_add','request_approved','gate_updated','qr_rotated');
    outcome:=CASE WHEN n>=6 THEN 'PASS' ELSE 'FAIL' END; details:='Audit events='||n;
  EXCEPTION WHEN OTHERS THEN outcome:='INCONCLUSIVE'; details:='SQLSTATE '||SQLSTATE;
  END;
  events:=events||jsonb_build_array(jsonb_build_object('n',15,'t','Attendance and correction actions audited','r',outcome,'d',details));

  -- Data is intentionally discarded. A real 2-student simultaneous test and HTTPS browser test are separate requirements.
  RAISE EXCEPTION 'ClassFlow intentionally rolls back fixtures' USING ERRCODE='CF001';
 EXCEPTION
  WHEN SQLSTATE 'CF001' THEN NULL;
  WHEN OTHERS THEN
    events:=events||jsonb_build_array(jsonb_build_object('n',0,'t','Setup or execution failure','r','INCONCLUSIVE','d','SQLSTATE '||SQLSTATE));
 END;
 INSERT INTO pg_temp.classflow_qr_test_results(test_no,test_name,result,details)
 SELECT (j->>'n')::integer,j->>'t',j->>'r',j->>'d' FROM jsonb_array_elements(events) j;
END $classflow$;
SELECT test_no,test_name,result,details,
 COUNT(*) FILTER(WHERE result='PASS') OVER() AS passed,
 COUNT(*) FILTER(WHERE result='FAIL') OVER() AS failed,
 COUNT(*) FILTER(WHERE result='INCONCLUSIVE') OVER() AS inconclusive
FROM pg_temp.classflow_qr_test_results ORDER BY test_no;