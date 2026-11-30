-- Current attendance RPC acceptance; isolated synthetic session; all writes rolled back.
-- Uses two existing student identities and one lecturer for role simulation, never their actual attendance.
-- Sequential last-seat check, not a concurrent two-connection test.
CREATE TEMP TABLE cf_qr_acceptance_results(name text,result text,detail text) ON COMMIT PRESERVE ROWS;
DO $test$
DECLARE
 teacher uuid; s1 uuid; s2 uuid; sid uuid:=gen_random_uuid(); tok uuid;
 r jsonb; results jsonb:='[]'; ok boolean; detail text;
BEGIN
 BEGIN
 SELECT id INTO teacher FROM public.profiles WHERE role='lecturer' ORDER BY id LIMIT 1;
 SELECT id INTO s1 FROM public.profiles WHERE role='student' ORDER BY id LIMIT 1;
 SELECT id INTO s2 FROM public.profiles WHERE role='student' AND id<>s1 ORDER BY id LIMIT 1;
 IF teacher IS NULL OR s1 IS NULL OR s2 IS NULL THEN RAISE EXCEPTION 'Need 2 student identities and 1 lecturer'; END IF;
 INSERT INTO public.class_sessions(id,course_name,session_title,starts_at,status) VALUES(sid,'CF-TEST','Synthetic QR acceptance',now(),'open');
 PERFORM set_config('request.jwt.claim.sub',teacher::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';

 BEGIN
 r:=NULL; r:=public.classflow_set_attendance_gate(sid,1,2,32.1,34.8,200,100,'Synthetic acceptance');
 ok:=coalesce(r->>'confirmed_count' = '1',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','QR gate setup','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_rotate_attendance_qr(sid,10); tok:=(r->>'token')::uuid;
 ok:=coalesce(tok IS NOT NULL,false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','QR rotate','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
PERFORM set_config('request.jwt.claim.sub',s1::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_set_attendance_gate(sid,99,99,32.1,34.8,200,100,'Unauthorized');
 ok:=coalesce(false,false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=SQLSTATE='42501'; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Student cannot configure gate','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(gen_random_uuid(),32.1,34.8,10);
 ok:=coalesce(r->>'status'='expired_or_invalid',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Invalid token','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,NULL,34.8,10);
 ok:=coalesce(r->>'status'='inaccurate_location',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Null location','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,101);
 ok:=coalesce(r->>'status'='inaccurate_location',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Poor GPS accuracy','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,33.1,34.8,10);
 ok:=coalesce(r->>'status'='outside_location',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Outside geofence','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='registered' AND r->>'remaining'='0',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','First student gets last seat','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='already_registered',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Duplicate QR check-in','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
PERFORM set_config('request.jwt.claim.sub',s2::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='capacity_full',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Second student denied at capacity','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));

 BEGIN
 r:=NULL; r:=public.classflow_cancel_my_checkin(sid,'Synthetic cancellation');
 ok:=coalesce(r->>'status'='not_registered',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Second student cannot cancel first','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
PERFORM set_config('request.jwt.claim.sub',s1::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_cancel_my_checkin(sid,'Synthetic cancellation');
 ok:=coalesce(r->>'status'='cancelled',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','First student cancellation','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
PERFORM set_config('request.jwt.claim.sub',s2::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='registered',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Released seat can be claimed','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
PERFORM set_config('request.jwt.claim.sub',teacher::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_set_attendance_gate(sid,0,2,32.1,34.8,200,100,'Synthetic cap reduction');
 ok:=coalesce(r->>'over_capacity'='true' AND r->>'registered_count'='1',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Cap reduction preserves attendance','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
UPDATE public.class_sessions SET status='closed' WHERE id=sid; PERFORM set_config('request.jwt.claim.sub',s1::text,true);
 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='closed',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Closed session rejects QR','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
EXECUTE 'RESET ROLE'; UPDATE public.attendance_gates SET qr_expires_at=now()-interval '1 second' WHERE session_id=sid; EXECUTE 'SET LOCAL ROLE authenticated';
 BEGIN
 r:=NULL; r:=public.classflow_check_in_qr(tok,32.1,34.8,10);
 ok:=coalesce(r->>'status'='expired_or_invalid',false); detail:=coalesce(r->>'status','RPC result checked');
 EXCEPTION WHEN OTHERS THEN ok:=false; detail:=SQLSTATE; END;
 results:=results||jsonb_build_array(jsonb_build_object('name','Expired token rejected','result',CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END,'detail',detail));
 RAISE EXCEPTION 'rollback fixtures' USING ERRCODE='CF001';
 EXCEPTION WHEN SQLSTATE 'CF001' THEN NULL;
 WHEN OTHERS THEN results:=results||jsonb_build_array(jsonb_build_object('name','Setup/execution','result','INCONCLUSIVE','detail',SQLSTATE)); END;
 INSERT INTO pg_temp.cf_qr_acceptance_results SELECT x->>'name',x->>'result',x->>'detail' FROM jsonb_array_elements(results) x;
END $test$;
SELECT * FROM pg_temp.cf_qr_acceptance_results;