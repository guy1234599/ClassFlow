"""Isolated CI PostgreSQL only. Real independent connections, synthetic identities."""
import os
import subprocess
import time
import uuid

def run(sql, name="cf-orchestrator"):
    return subprocess.check_output(
        ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
        env=dict(os.environ, PGAPPNAME=name), text=True, timeout=20).strip()

def call(student, token):
    return f"SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','{student}',true); SELECT public.classflow_check_in_qr('{token}',32,35,10)->>'status';"

student1="11111111-1111-4111-8111-111111111111"
teacher="22222222-2222-4222-8222-222222222222"
student2="33333333-3333-4333-8333-333333333333"
run(f"INSERT INTO auth.users(id,email) VALUES ('{student2}','second@classflow.test'); INSERT INTO public.profiles(id,role) VALUES ('{student2}','student');")
for attempt in range(3):
    sid, token = str(uuid.uuid4()), str(uuid.uuid4())
    run(f"""INSERT INTO public.class_sessions(id,course_name,session_title,status) VALUES ('{sid}','CI','Last seat','open');
    INSERT INTO public.attendance_gates(session_id,confirmed_count,raw_detected_count,latitude,longitude,radius_m,max_accuracy_m,qr_token,qr_expires_at,updated_by)
    VALUES ('{sid}',1,1,32,35,200,200,'{token}',now()+interval '1 hour','{teacher}');""")
    first = subprocess.Popen(["psql","-X","-qAt","-v","ON_ERROR_STOP=1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=dict(os.environ,PGAPPNAME="cf-first"))
    second = None
    try:
        first.stdin.write("BEGIN; "+call(student1,token)+"\n")
        first.stdin.flush()
        assert first.stdout.readline().strip()==student1
        assert first.stdout.readline().strip()=="registered"
        # First transaction has registered but is deliberately not committed.
        second=subprocess.Popen(["psql","-X","-qAt","-v","ON_ERROR_STOP=1","-c","BEGIN; "+call(student2,token)+" COMMIT;"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,env=dict(os.environ,PGAPPNAME="cf-second"))
        deadline=time.monotonic()+10
        observed=False
        while time.monotonic()<deadline:
            if run("SELECT count(*) FROM pg_stat_activity WHERE application_name='cf-second' AND wait_event_type='Lock';")=="1":
                observed=True
                break
            if second.poll() is not None:
                break
            time.sleep(.1)
        assert observed, "Second connection never demonstrably waited on a lock"
        first.stdin.write("COMMIT;\n\\q\n")
        first.stdin.flush()
        assert first.wait(timeout=10)==0
        output, errors=second.communicate(timeout=10)
        assert second.returncode==0, errors
        assert output.strip().splitlines()[-1]=="capacity_full", output
        assert run(f"SELECT count(*) FROM public.attendance_records WHERE session_id='{sid}'")=="1"
        print(f"PASS concurrent last-seat attempt {attempt+1}: lock observed; exactly one row")
    finally:
        for process in (first,second):
            if process is not None and process.poll() is None:
                process.kill()
                process.wait()
        run(f"DELETE FROM public.class_sessions WHERE id='{sid}';")
