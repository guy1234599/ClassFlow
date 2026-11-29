-- ClassFlow QR/GPS attendance v2 — ONE-CLASS PROTOTYPE MIGRATION.
-- Review and apply in the project's TEST Supabase SQL Editor only.
-- Requires existing profiles(id,role), class_sessions(id,status), attendance_records.
-- Do not apply to production or a different schema without review.
-- WARNING: Old SQL-role acceptance suite assumes direct INSERT; replace with v2 tests.
BEGIN;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS display_name text;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_display_name_length;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_display_name_length
  CHECK (display_name IS NULL OR char_length(btrim(display_name)) BETWEEN 1 AND 120);

-- Allow self-updating only the name, never role/id.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
DROP POLICY IF EXISTS profiles_update_own_name ON public.profiles;
CREATE POLICY profiles_update_own_name ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
-- SECURITY DEFINER role helper avoids recursive RLS policy on profiles.
CREATE OR REPLACE FUNCTION public.classflow_is_lecturer()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p
                 WHERE p.id = (SELECT auth.uid()) AND p.role = 'lecturer');
$$;
REVOKE ALL ON FUNCTION public.classflow_is_lecturer() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.classflow_is_lecturer() TO authenticated;
DROP POLICY IF EXISTS profiles_read_lecturer ON public.profiles;
-- Intentional one-class demo scope; enforce course ownership in future.
CREATE POLICY profiles_read_lecturer ON public.profiles FOR SELECT TO authenticated
  USING (public.classflow_is_lecturer());

CREATE TABLE IF NOT EXISTS public.attendance_gates (
  session_id uuid PRIMARY KEY REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  confirmed_count integer NOT NULL CHECK (confirmed_count BETWEEN 0 AND 10000),
  raw_detected_count integer CHECK (raw_detected_count BETWEEN 0 AND 10000),
  latitude double precision,
  longitude double precision,
  radius_m integer NOT NULL DEFAULT 200 CHECK (radius_m BETWEEN 30 AND 1000),
  max_accuracy_m integer NOT NULL DEFAULT 200 CHECK (max_accuracy_m BETWEEN 10 AND 1000),
  qr_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  qr_expires_at timestamptz,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_gate_location CHECK ((latitude IS NULL AND longitude IS NULL) OR
    (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
CREATE TABLE IF NOT EXISTS public.attendance_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  target_student_id uuid REFERENCES auth.users(id),
  action text NOT NULL CHECK(action IN ('gate_created','gate_updated','qr_rotated','check_in','cancel','lecturer_add','lecturer_remove','request_approved','request_rejected')),
  reason text NOT NULL DEFAULT '',
  previous_count integer,
  updated_count integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS classflow_attendance_audit_session_idx ON public.attendance_audit_events(session_id,created_at);
CREATE TABLE IF NOT EXISTS public.attendance_correction_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.class_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id),
  desired_present boolean NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES auth.users(id),
  resolved_at timestamptz,
  lecturer_note text
);
CREATE UNIQUE INDEX IF NOT EXISTS classflow_one_pending_correction
  ON public.attendance_correction_requests(session_id,student_id) WHERE status='pending';

ALTER TABLE public.attendance_gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_correction_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_gates,public.attendance_audit_events,public.attendance_correction_requests FROM anon,authenticated;
GRANT SELECT ON public.attendance_gates,public.attendance_audit_events TO authenticated;
GRANT SELECT ON public.attendance_correction_requests TO authenticated;
DROP POLICY IF EXISTS gate_read_lecturer ON public.attendance_gates;
CREATE POLICY gate_read_lecturer ON public.attendance_gates FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));
DROP POLICY IF EXISTS audit_read_lecturer ON public.attendance_audit_events;
CREATE POLICY audit_read_lecturer ON public.attendance_audit_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));
DROP POLICY IF EXISTS correction_read_own ON public.attendance_correction_requests;
CREATE POLICY correction_read_own ON public.attendance_correction_requests FOR SELECT TO authenticated
  USING (student_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS correction_read_lecturer ON public.attendance_correction_requests;
CREATE POLICY correction_read_lecturer ON public.attendance_correction_requests FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(SELECT auth.uid()) AND p.role='lecturer'));

-- CRITICAL SECURITY CHANGE: prevent bypass of quota, QR and GPS by direct REST insert/delete.
DROP POLICY IF EXISTS attendance_insert_student ON public.attendance_records;
REVOKE INSERT,UPDATE,DELETE ON public.attendance_records FROM authenticated;

CREATE OR REPLACE FUNCTION public.classflow_set_attendance_gate(
  p_session_id uuid,p_confirmed_count integer,p_raw_detected_count integer,
  p_latitude double precision,p_longitude double precision,
  p_radius_m integer DEFAULT 200,p_max_accuracy_m integer DEFAULT 200,
  p_reason text DEFAULT 'Lecturer approved count'
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid(); v_status text; v_old integer; v_active integer;
BEGIN
  IF v_actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=v_actor AND role='lecturer') THEN
    RAISE EXCEPTION 'Only a lecturer may configure attendance' USING ERRCODE='42501';
  END IF;
  IF p_confirmed_count IS NULL OR p_confirmed_count NOT BETWEEN 0 AND 10000 OR
     (p_raw_detected_count IS NOT NULL AND p_raw_detected_count NOT BETWEEN 0 AND 10000) OR
     p_radius_m IS NULL OR p_radius_m NOT BETWEEN 30 AND 1000 OR
     p_max_accuracy_m IS NULL OR p_max_accuracy_m NOT BETWEEN 10 AND 1000 OR
     p_latitude IS NULL OR p_longitude IS NULL OR
     p_latitude NOT BETWEEN -90 AND 90 OR p_longitude NOT BETWEEN -180 AND 180 OR
     char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN
    RAISE EXCEPTION 'Invalid count, GPS venue or reason' USING ERRCODE='22023';
  END IF;
  SELECT status INTO v_status FROM public.class_sessions WHERE id=p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown class session' USING ERRCODE='22023'; END IF;
  SELECT confirmed_count INTO v_old FROM public.attendance_gates WHERE session_id=p_session_id FOR UPDATE;
  INSERT INTO public.attendance_gates(session_id,confirmed_count,raw_detected_count,latitude,longitude,radius_m,max_accuracy_m,updated_by)
    VALUES(p_session_id,p_confirmed_count,p_raw_detected_count,p_latitude,p_longitude,p_radius_m,p_max_accuracy_m,v_actor)
    ON CONFLICT(session_id) DO UPDATE SET confirmed_count=excluded.confirmed_count,
      raw_detected_count=excluded.raw_detected_count,latitude=excluded.latitude,longitude=excluded.longitude,
      radius_m=excluded.radius_m,max_accuracy_m=excluded.max_accuracy_m,updated_by=v_actor,updated_at=now();
  SELECT COUNT(*) INTO v_active FROM public.attendance_records WHERE session_id=p_session_id;
  INSERT INTO public.attendance_audit_events(session_id,actor_id,action,reason,previous_count,updated_count)
    VALUES(p_session_id,v_actor,CASE WHEN v_old IS NULL THEN 'gate_created' ELSE 'gate_updated' END,btrim(p_reason),v_old,p_confirmed_count);
  RETURN jsonb_build_object('confirmed_count',p_confirmed_count,'registered_count',v_active,
    'remaining',greatest(0,p_confirmed_count-v_active),'over_capacity',v_active>p_confirmed_count);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_rotate_attendance_qr(p_session_id uuid,p_minutes integer DEFAULT 10)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_gate public.attendance_gates%ROWTYPE;v_status text;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='lecturer') THEN
   RAISE EXCEPTION 'Only a lecturer may rotate QR' USING ERRCODE='42501'; END IF;
 IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'QR lifetime must be 1–60 minutes' USING ERRCODE='22023'; END IF;
 SELECT status INTO v_status FROM public.class_sessions WHERE id=p_session_id FOR UPDATE;
 SELECT * INTO v_gate FROM public.attendance_gates WHERE session_id=p_session_id FOR UPDATE;
 IF NOT FOUND OR v_status <> 'open' OR v_gate.latitude IS NULL OR v_gate.longitude IS NULL THEN
   RAISE EXCEPTION 'Open session and approved GPS/count required' USING ERRCODE='22023'; END IF;
 UPDATE public.attendance_gates SET qr_token=gen_random_uuid(),qr_expires_at=now()+make_interval(mins=>p_minutes),
   updated_at=now(),updated_by=v_actor WHERE session_id=p_session_id
   RETURNING * INTO v_gate;
 INSERT INTO public.attendance_audit_events(session_id,actor_id,action,reason)
   VALUES(p_session_id,v_actor,'qr_rotated','New expiring class QR');
 RETURN jsonb_build_object('token',v_gate.qr_token::text,'expires_at',v_gate.qr_expires_at);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_get_join_session(p_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_session uuid;v_title text;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='student') THEN
   RAISE EXCEPTION 'Sign in as a student to join' USING ERRCODE='42501'; END IF;
 SELECT g.session_id,s.session_title INTO v_session,v_title FROM public.attendance_gates g
 JOIN public.class_sessions s ON s.id=g.session_id WHERE g.qr_token=p_token AND g.qr_expires_at>now() AND s.status='open';
 IF v_session IS NULL THEN RETURN jsonb_build_object('status','expired_or_invalid'); END IF;
 RETURN jsonb_build_object('status','ok','session_id',v_session,'session_title',v_title);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_attendance_status(p_session_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_gate public.attendance_gates%ROWTYPE;v_active integer;v_mine boolean;v_lecturer boolean;
BEGIN
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 SELECT role='lecturer' INTO v_lecturer FROM public.profiles WHERE id=v_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_gate FROM public.attendance_gates WHERE session_id=p_session_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('configured',false,'registered_count',0,'checked_in',false); END IF;
 SELECT COUNT(*) INTO v_active FROM public.attendance_records WHERE session_id=p_session_id;
 SELECT EXISTS(SELECT 1 FROM public.attendance_records WHERE session_id=p_session_id AND student_id=v_actor) INTO v_mine;
 RETURN jsonb_build_object('configured',true,'confirmed_count',v_gate.confirmed_count,'registered_count',v_active,
 'remaining',greatest(0,v_gate.confirmed_count-v_active),'over_capacity',v_active>v_gate.confirmed_count,
 'checked_in',v_mine,'qr_expires_at',CASE WHEN v_lecturer THEN v_gate.qr_expires_at ELSE null END);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_check_in_qr(p_token uuid,p_latitude double precision,p_longitude double precision,p_accuracy_m double precision)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_gate public.attendance_gates%ROWTYPE;v_status text;v_existing boolean;v_count integer;v_distance double precision;v_session_id uuid;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='student') THEN
   RAISE EXCEPTION 'Student login required' USING ERRCODE='42501'; END IF;
 -- Lock session first, then gate; same order as save_gate. Ensures close/check-in
 -- and final-seat concurrency are serialized, without deadlocks against cap updates.
 SELECT g.session_id INTO v_session_id FROM public.attendance_gates g WHERE g.qr_token=p_token;
 IF v_session_id IS NULL THEN RETURN jsonb_build_object('status','expired_or_invalid'); END IF;
 SELECT status INTO v_status FROM public.class_sessions WHERE id=v_session_id FOR UPDATE;
 SELECT * INTO v_gate FROM public.attendance_gates WHERE session_id=v_session_id FOR UPDATE;
 IF NOT FOUND OR v_gate.qr_token<>p_token OR v_gate.qr_expires_at IS NULL OR v_gate.qr_expires_at<=now() THEN
   RETURN jsonb_build_object('status','expired_or_invalid'); END IF;
 IF v_status <> 'open' THEN RETURN jsonb_build_object('status','closed'); END IF;
 SELECT EXISTS(SELECT 1 FROM public.attendance_records WHERE session_id=v_session_id AND student_id=v_actor) INTO v_existing;
 IF v_existing THEN RETURN jsonb_build_object('status','already_registered'); END IF;
 IF p_latitude IS NULL OR p_longitude IS NULL OR p_accuracy_m IS NULL OR
    p_latitude NOT BETWEEN -90 AND 90 OR p_longitude NOT BETWEEN -180 AND 180 OR
    p_accuracy_m < 0 OR p_accuracy_m>v_gate.max_accuracy_m THEN
   RETURN jsonb_build_object('status','inaccurate_location'); END IF;
 IF v_gate.latitude IS NULL OR v_gate.longitude IS NULL THEN RETURN jsonb_build_object('status','venue_not_configured'); END IF;
 v_distance:=6371000.0*2.0*asin(least(1.0,sqrt(
    power(sin(radians(p_latitude-v_gate.latitude)/2.0),2)
   +cos(radians(v_gate.latitude))*cos(radians(p_latitude))
    *power(sin(radians(p_longitude-v_gate.longitude)/2.0),2))));
 IF v_distance>v_gate.radius_m THEN RETURN jsonb_build_object('status','outside_location','distance_m',round(v_distance::numeric)); END IF;
 SELECT COUNT(*) INTO v_count FROM public.attendance_records WHERE session_id=v_session_id;
 IF v_count>=v_gate.confirmed_count THEN
   RETURN jsonb_build_object('status','capacity_full','registered_count',v_count,'confirmed_count',v_gate.confirmed_count); END IF;
 INSERT INTO public.attendance_records(session_id,student_id,method) VALUES(v_session_id,v_actor,'web');
 INSERT INTO public.attendance_audit_events(session_id,actor_id,target_student_id,action,reason)
   VALUES(v_session_id,v_actor,v_actor,'check_in','Validated QR and location');
 RETURN jsonb_build_object('status','registered','registered_count',v_count+1,'confirmed_count',v_gate.confirmed_count,
   'remaining',v_gate.confirmed_count-v_count-1);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_cancel_my_checkin(p_session_id uuid,p_reason text DEFAULT 'Student cancelled own check-in')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_status text;v_count integer;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='student') THEN
   RAISE EXCEPTION 'Student required' USING ERRCODE='42501';END IF;
 IF char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Reason is required' USING ERRCODE='22023';END IF;
 SELECT status INTO v_status FROM public.class_sessions WHERE id=p_session_id FOR UPDATE;
 PERFORM 1 FROM public.attendance_gates WHERE session_id=p_session_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','gate_not_configured');END IF;
 IF v_status <> 'open' THEN RETURN jsonb_build_object('status','closed');END IF;
 DELETE FROM public.attendance_records WHERE session_id=p_session_id AND student_id=v_actor;
 GET DIAGNOSTICS v_count=ROW_COUNT;
 IF v_count=0 THEN RETURN jsonb_build_object('status','not_registered');END IF;
 INSERT INTO public.attendance_audit_events(session_id,actor_id,target_student_id,action,reason)
   VALUES(p_session_id,v_actor,v_actor,'cancel',btrim(p_reason));
 RETURN jsonb_build_object('status','cancelled');
END $$;

CREATE OR REPLACE FUNCTION public.classflow_lecturer_correct_checkin(p_session_id uuid,p_student_id uuid,p_present boolean,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_gate public.attendance_gates%ROWTYPE;v_active integer;v_exists boolean;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='lecturer') THEN
   RAISE EXCEPTION 'Lecturer required' USING ERRCODE='42501';END IF;
 IF p_present IS NULL OR char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 500 THEN
   RAISE EXCEPTION 'Present state and reason required' USING ERRCODE='22023';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_student_id AND role='student') THEN
   RAISE EXCEPTION 'Target must be an enrolled student in production' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM public.class_sessions WHERE id=p_session_id FOR UPDATE;
 SELECT * INTO v_gate FROM public.attendance_gates WHERE session_id=p_session_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','gate_not_configured');END IF;
 SELECT EXISTS(SELECT 1 FROM public.attendance_records WHERE session_id=p_session_id AND student_id=p_student_id) INTO v_exists;
 IF v_exists=p_present THEN RETURN jsonb_build_object('status','unchanged');END IF;
 IF p_present THEN
   SELECT COUNT(*) INTO v_active FROM public.attendance_records WHERE session_id=p_session_id;
   IF v_active>=v_gate.confirmed_count THEN RETURN jsonb_build_object('status','capacity_full');END IF;
   INSERT INTO public.attendance_records(session_id,student_id,method) VALUES(p_session_id,p_student_id,'lecturer_manual');
 ELSE
   DELETE FROM public.attendance_records WHERE session_id=p_session_id AND student_id=p_student_id;
 END IF;
 INSERT INTO public.attendance_audit_events(session_id,actor_id,target_student_id,action,reason)
   VALUES(p_session_id,v_actor,p_student_id,CASE WHEN p_present THEN 'lecturer_add' ELSE 'lecturer_remove' END,btrim(p_reason));
 RETURN jsonb_build_object('status',CASE WHEN p_present THEN 'added' ELSE 'removed' END);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_student_request_correction(p_session_id uuid,p_desired_present boolean,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_request uuid;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='student') THEN
   RAISE EXCEPTION 'Student required' USING ERRCODE='42501';END IF;
 IF p_desired_present IS NULL OR char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 3 AND 1000 THEN
   RAISE EXCEPTION 'Reason must contain 3–1000 characters' USING ERRCODE='22023';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.class_sessions WHERE id=p_session_id) THEN RAISE EXCEPTION 'Unknown session' USING ERRCODE='22023';END IF;
 INSERT INTO public.attendance_correction_requests(session_id,student_id,desired_present,reason)
 VALUES(p_session_id,v_actor,p_desired_present,btrim(p_reason)) RETURNING id INTO v_request;
 RETURN jsonb_build_object('status','pending','request_id',v_request);
END $$;

CREATE OR REPLACE FUNCTION public.classflow_lecturer_resolve_correction(p_request_id uuid,p_approve boolean,p_note text DEFAULT 'Reviewed by lecturer')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid := auth.uid();v_req public.attendance_correction_requests%ROWTYPE;v_result jsonb;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v_actor AND role='lecturer') THEN
   RAISE EXCEPTION 'Lecturer required' USING ERRCODE='42501'; END IF;
 IF p_approve IS NULL OR char_length(btrim(coalesce(p_note,''))) NOT BETWEEN 3 AND 500 THEN
   RAISE EXCEPTION 'Approval and reason required' USING ERRCODE='22023';END IF;
 SELECT * INTO v_req FROM public.attendance_correction_requests WHERE id=p_request_id FOR UPDATE;
 IF NOT FOUND OR v_req.status <> 'pending' THEN RETURN jsonb_build_object('status','not_pending');END IF;
 IF p_approve THEN
   v_result:=public.classflow_lecturer_correct_checkin(v_req.session_id,v_req.student_id,v_req.desired_present,p_note);
   IF v_result->>'status' NOT IN ('added','removed','unchanged') THEN RETURN v_result;END IF;
 END IF;
 UPDATE public.attendance_correction_requests SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
 resolved_by=v_actor,resolved_at=now(),lecturer_note=btrim(p_note) WHERE id=p_request_id;
 INSERT INTO public.attendance_audit_events(session_id,actor_id,target_student_id,action,reason)
 VALUES(v_req.session_id,v_actor,v_req.student_id,CASE WHEN p_approve THEN 'request_approved' ELSE 'request_rejected' END,btrim(p_note));
 RETURN jsonb_build_object('status',CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END);
END $$;

-- For this prototype, students can update names but never write attendance directly.
-- A future multi-course migration must replace broad lecturer visibility with course ownership.
REVOKE ALL ON FUNCTION public.classflow_set_attendance_gate(uuid,integer,integer,double precision,double precision,integer,integer,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_rotate_attendance_qr(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_get_join_session(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_attendance_status(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_check_in_qr(uuid,double precision,double precision,double precision) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_cancel_my_checkin(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_lecturer_correct_checkin(uuid,uuid,boolean,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_student_request_correction(uuid,boolean,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.classflow_lecturer_resolve_correction(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.classflow_set_attendance_gate(uuid,integer,integer,double precision,double precision,integer,integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_rotate_attendance_qr(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_get_join_session(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_attendance_status(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_check_in_qr(uuid,double precision,double precision,double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_cancel_my_checkin(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_lecturer_correct_checkin(uuid,uuid,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_student_request_correction(uuid,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.classflow_lecturer_resolve_correction(uuid,boolean,text) TO authenticated;

COMMIT;