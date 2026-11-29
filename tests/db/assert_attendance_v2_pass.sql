-- Fail CI if the v2 test suite does not yield 15 PASS results.
DO $$
DECLARE c integer; failed integer; inconclusive integer;
BEGIN
 SELECT COUNT(*) FILTER(WHERE result='PASS'),
        COUNT(*) FILTER(WHERE result='FAIL'),
        COUNT(*) FILTER(WHERE result='INCONCLUSIVE')
 INTO c,failed,inconclusive FROM pg_temp.classflow_qr_test_results;
 IF c IS DISTINCT FROM 15 OR failed<>0 OR inconclusive<>0 THEN
   RAISE EXCEPTION 'ClassFlow v2 SQL acceptance FAILED: pass %, fail %, inconclusive %',c,failed,inconclusive;
 END IF;
 RAISE NOTICE 'ClassFlow v2 SQL acceptance: % PASS, 0 FAIL, 0 INCONCLUSIVE',c;
END $$;