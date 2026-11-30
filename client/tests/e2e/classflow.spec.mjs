import { test, expect } from '@playwright/test';

const BASE = 'http://127.0.0.1:4173';
const LECTURER = '11111111-1111-4111-8111-111111111111';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SESSION = '33333333-3333-4333-8333-333333333333';
const SECOND_SESSION = '44444444-4444-4444-8444-444444444444';
const TOKEN = '55555555-5555-4555-8555-555555555555';
const OTHER_TOKEN = '66666666-6666-4666-8666-666666666666';
const STAMP = '2026-11-29T11:00:00.000Z';
const AFTER = '2099-11-29T11:00:00.000Z';

function newStore(options = {}) {
  return {
    sessions: [{ id: SESSION, course_name: 'OOP', session_title: 'Automated Test Session', status: 'open' }],
    profiles: [
      { id: LECTURER, role: 'lecturer', display_name: 'Test Lecturer' },
      { id: STUDENT, role: 'student', display_name: '=SUM(1,2)' },
    ],
    roster: options.roster || [],
    feedback: [],
    polls: [],
    options: [],
    votes: [],
    requests: [],
    audit: [],
    gate: options.gate === undefined ? {
      session_id: SESSION, confirmed_count: 2, raw_detected_count: 2,
      latitude: 32.1, longitude: 34.8, radius_m: 200, max_accuracy_m: 200,
      qr_token: TOKEN, qr_expires_at: AFTER,
    } : options.gate,
    unexpected: [],
    checkInCalls: [],
  };
}

function jsonReply(route, payload, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-client-info,x-supabase-api-version',
    },
    body: JSON.stringify(payload),
  });
}

async function fakeSupabase(page, store) {
  let loggedIn = STUDENT;
  await page.route('https://classflow-e2e.supabase.co/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    const body = ['POST', 'PATCH'].includes(method) && !path.startsWith('/functions/') ? (req.postDataJSON() ?? {}) : {};
    const asObject = String(req.headers().accept ?? '').includes('application/vnd.pgrst.object+json');
    const send = (payload, status) => jsonReply(route, payload, status);
    const eq = name => String(url.searchParams.get(name) ?? '').replace(/^eq\./u, '');
    const filtered = rows => rows.filter(row => {
      for (const [name, val] of url.searchParams.entries()) {
        if (val.startsWith('eq.') && row[name] !== val.slice(3)) return false;
      }
      return true;
    });
    const select = rows => {
      const chosen = filtered(rows);
      return send(asObject ? (chosen[0] ?? null) : chosen);
    };

    if (method === 'OPTIONS') return send({});
    if (path === '/auth/v1/token' && method === 'POST') {
      loggedIn = String(body.email ?? '').startsWith('lecturer') ? LECTURER : STUDENT;
      const email = loggedIn === LECTURER ? 'lecturer@example.test' : 'student@example.test';
      const now = Math.floor(Date.now() / 1000);
      return send({
        access_token: 'fake_token_for_browser_test',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: now + 3600,
        refresh_token: 'fake_refresh_token',
        user: { id: loggedIn, email, aud: 'authenticated', role: 'authenticated',
          created_at: STAMP, app_metadata: { provider: 'email' }, user_metadata: {} },
      });
    }
    if (path === '/auth/v1/user' && method === 'GET') {
      const profile = store.profiles.find(p => p.id === loggedIn);
      return send({ id: loggedIn, email: profile?.role + '@example.test',
        aud: 'authenticated', role: 'authenticated', created_at: STAMP });
    }
    if (path === '/auth/v1/logout') return send({});
    if (path === '/functions/v1/classflow-ai' && method === 'POST') {
      if (url.searchParams.get('operation') === 'homework-review') return send({review:'Fixture comparison: review duplicate handling.',model:'fixture',status:'draft',note:'Mock response'});
      return send({detail:'Lecturer authorization required'},403);
    }
    if (path.startsWith('/rest/v1/rpc/') && method === 'POST') {
      const name = path.slice('/rest/v1/rpc/'.length);
      switch (name) {
        case 'classflow_get_join_session':
          return send(body.p_token === TOKEN ? { status: 'ok', session_id: SESSION }
            : { status: 'expired_or_invalid' });
        case 'classflow_attendance_status':
          return send({
            configured: !!store.gate,
            registered_count: store.roster.length,
            confirmed_count: store.gate?.confirmed_count ?? 0,
            remaining: Math.max(0, (store.gate?.confirmed_count ?? 0) - store.roster.length),
            checked_in: store.roster.some(r => r.student_id === loggedIn),
          });
        case 'classflow_check_in_qr': {
          store.checkInCalls.push(body);
          let status = 'registered';
          if (body.p_token !== store.gate?.qr_token) status = 'expired_or_invalid';
          else if ((body.p_accuracy_m ?? 10000) > store.gate.max_accuracy_m) status = 'inaccurate_location';
          else if (Math.abs(body.p_latitude - store.gate.latitude) > 0.05 ||
                   Math.abs(body.p_longitude - store.gate.longitude) > 0.05) status = 'outside_location';
          else if (store.roster.some(r => r.student_id === loggedIn)) status = 'already_registered';
          else if (store.roster.length >= store.gate.confirmed_count) status = 'capacity_full';
          if (status === 'registered') store.roster.push({
            id: 'attendance-test', session_id: SESSION, student_id: loggedIn,
            checked_in_at: STAMP, method: 'web',
          });
          return send({ status });
        }
        case 'classflow_set_attendance_gate':
          store.gate = {
            session_id: SESSION,
            confirmed_count: body.p_confirmed_count, raw_detected_count: body.p_raw_detected_count,
            latitude: body.p_latitude, longitude: body.p_longitude,
            radius_m: body.p_radius_m, max_accuracy_m: body.p_max_accuracy_m,
            qr_token: OTHER_TOKEN, qr_expires_at: null,
          };
          return send({ status: 'ok' });
        case 'classflow_rotate_attendance_qr':
          store.gate.qr_token = TOKEN;
          store.gate.qr_expires_at = AFTER;
          return send({ token: TOKEN, expires_at: AFTER });
        case 'classflow_cancel_my_checkin':
          store.roster = store.roster.filter(r => r.student_id !== loggedIn);
          store.audit.push({ id: 'audit-cancel', session_id: SESSION, actor_id: loggedIn,
            target_student_id: loggedIn, action: 'cancel',
            reason: body.p_reason, created_at: STAMP });
          return send({ status: 'cancelled' });
        case 'classflow_student_request_correction':
          store.requests.push({ id: 'request-1', session_id: SESSION, student_id: loggedIn,
            desired_present: body.p_desired_present, reason: body.p_reason, status: 'pending',
            created_at: STAMP });
          return send({ status: 'pending' });
        case 'classflow_lecturer_resolve_correction': {
          const r = store.requests.find(r => r.id === body.p_request_id);
          if (r) {
            r.status = body.p_approve ? 'approved' : 'rejected';
            if (body.p_approve && r.desired_present &&
                !store.roster.some(a => a.student_id === r.student_id)) {
              store.roster.push({ id: 'attendance-corrected', session_id: SESSION,
                student_id: r.student_id, checked_in_at: STAMP, method: 'lecturer_manual' });
            }
            store.audit.push({ id: 'audit-resolution', session_id: SESSION, actor_id: LECTURER,
              target_student_id: r.student_id, action: 'request_approved',
              reason: body.p_note, created_at: STAMP });
          }
          return send({ status: r?.status ?? 'not_found' });
        }
        default: break;
      }
    }
    if (path.startsWith('/rest/v1/') && !path.includes('/rpc/')) {
      const table = path.slice('/rest/v1/'.length);
      if (method === 'GET') {
        switch (table) {
          case 'profiles': return select(store.profiles);
          case 'class_sessions': return select(store.sessions);
          case 'attendance_records': return select(store.roster);
          case 'feedback_messages': return select(store.feedback);
          case 'polls': return select(store.polls);
          case 'poll_options': return select(store.options);
          case 'poll_votes': return select(store.votes);
          case 'attendance_gates': return select(store.gate ? [store.gate] : []);
          case 'attendance_audit_events': return select(store.audit);
          case 'attendance_correction_requests': return select(store.requests);
          default: break;
        }
      }
      if (method === 'POST') {
        switch (table) {
          case 'class_sessions': {
            const created = { ...body, id: SECOND_SESSION };
            store.sessions.push(created);
            return send(asObject ? created : [created]);
          }
          case 'feedback_messages':
            store.feedback.push({ ...body, id: 'feedback-1', created_at: STAMP });
            return send([]);
          case 'polls': {
            const poll = { ...body, id: 'poll-1' };
            store.polls.push(poll);
            return send(asObject ? poll : [poll]);
          }
          case 'poll_options':
            for (const item of body) store.options.push({ ...item,
              id: 'option-' + (store.options.length + 1) });
            return send([]);
          case 'poll_votes':
            store.votes.push({ ...body, id: 'vote-1' });
            return send([]);
          default: break;
        }
      }
      if (method === 'PATCH') {
        if (table === 'class_sessions') {
          const item = store.sessions.find(s => s.id === eq('id'));
          if (item) Object.assign(item, body);
          return url.searchParams.has('select') ? send(asObject ? (item ?? null) : item ? [item] : []) : send([]);
        }
        if (table === 'polls') {
          const item = store.polls.find(p => p.id === eq('id'));
          if (item) Object.assign(item, body);
          return send([]);
        }
        if (table === 'profiles') {
          const item = store.profiles.find(p => p.id === eq('id'));
          if (item) Object.assign(item, body);
          return send([]);
        }
      }
    }
    store.unexpected.push(method + ' ' + path);
    return send({ code: 'UNMOCKED', message: 'Unexpected mock API request: ' + path }, 500);
  });
}

async function login(page, role) {
  await page.goto(BASE);
  await page.getByLabel('Email').fill(role + '@example.test');
  await page.getByLabel('Password').fill('fixture-password-only');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Role:')).toContainText(role);
}

async function classroom(page) {
  await page.getByRole('button', { name: 'Open classroom' }).first().click();
}

test('lecturer creates a session and opens it', async ({ page }) => {
  const data = newStore();
  await fakeSupabase(page, data);
  await login(page, 'lecturer');
  await page.getByLabel('Course', { exact: true }).fill('Software Engineering');
  await page.getByLabel('Session title').fill('E2E-created session');
  await page.getByRole('button', { name: 'Create session', exact: true }).click();
  await expect(page.getByText('New class session created.')).toBeVisible();
  await expect(page.getByText('E2E-created session').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open session' })).toBeEnabled();
  await page.getByRole('button', { name: 'Open session' }).click();
  await expect(page.getByText('Session is now open')).toBeVisible();
  expect(data.sessions.find(s => s.id === SECOND_SESSION)?.status).toBe('open');
  const card = page.locator('article').filter({has: page.getByRole('heading',{name:'E2E-created session',exact:true})}).first();
  await expect(card.getByText('Status: open',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Close session',exact:true}).click();
  await expect(page.getByText('Session is now closed')).toBeVisible();
  await expect(card.getByText('Status: closed',{exact:true})).toBeVisible();
  expect(data.sessions.find(s => s.id === SECOND_SESSION)?.status).toBe('closed');
  expect(data.unexpected).toEqual([]);
});

test('lecturer configures attendance gate, generates QR and exports safe named CSV', async ({ page }) => {
  const data = newStore({ gate: null, roster: [
    { id: 'attendance-1', session_id: SESSION, student_id: STUDENT,
      checked_in_at: STAMP, method: 'web' },
  ] });
  await fakeSupabase(page, data);
  await login(page, 'lecturer');
  await classroom(page);
  await page.getByRole('button', { name: 'Attendance & QR' }).click();
  await page.getByLabel('Approved total count').fill('2');
  await page.getByLabel('Classroom latitude').fill('32.1');
  await page.getByLabel('Classroom longitude').fill('34.8');
  await page.getByRole('button', { name: 'Save approved count and venue' }).click();
  await expect(page.getByText('Confirmed capacity and approved venue saved')).toBeVisible();
  await page.getByRole('button', { name: 'Generate / rotate QR' }).click();
  await expect(page.getByText(BASE + '/?join=' + TOKEN)).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export named CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('attendance-named-');
  const stream = await download.createReadStream();
  let csv = '';
  for await (const chunk of stream) csv += chunk.toString('utf8');
  expect(csv).toContain('student_id');
  expect(csv).toContain("'=SUM(1,2)");
  expect(csv).toContain(STUDENT);
  expect(data.unexpected).toEqual([]);
});

test('student QR check-in records once; cancellation releases the place', async ({ page, context }) => {
  const data = newStore();
  await fakeSupabase(page, data);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 32.1, longitude: 34.8, accuracy: 5 });
  await page.goto(BASE + '/?join=' + TOKEN);
  await page.getByLabel('Email').fill('student@example.test');
  await page.getByLabel('Password').fill('fixture-password-only');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('QR invitation verified.')).toBeVisible();
  await page.getByRole('button', { name: 'Check in with QR + GPS' }).click();
  await expect(page.getByText('Attendance registered successfully.')).toBeVisible();
  expect(data.roster).toHaveLength(1);
  await expect(page.getByRole('button', { name: 'Already checked in' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Already checked in' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel my attendance' }).click();
  await expect(page.getByText('Your check-in was cancelled.')).toBeVisible();
  expect(data.roster).toHaveLength(0);
  expect(data.checkInCalls).toHaveLength(1);
  expect(data.unexpected).toEqual([]);
});

test('outside-GPS check-in is denied and student can request a correction', async ({ page, context }) => {
  const data = newStore();
  await fakeSupabase(page, data);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 31.1, longitude: 35.8, accuracy: 5 });
  await page.goto(BASE + '/?join=' + TOKEN);
  await page.getByLabel('Email').fill('student@example.test');
  await page.getByLabel('Password').fill('fixture-password-only');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('QR invitation verified.')).toBeVisible();
  await page.getByRole('button', { name: 'Check in with QR + GPS' }).click();
  await expect(page.getByText('outside the configured classroom radius')).toBeVisible();
  expect(data.roster).toHaveLength(0);
  await page.getByLabel('Explain your request').fill('I need a review of my check-in');
  await page.getByRole('button', { name: 'Send request to lecturer' }).click();
  await expect(page.getByText('Correction request: pending')).toBeVisible();
  expect(data.requests).toHaveLength(1);
  expect(data.unexpected).toEqual([]);
});

test('lecturer approves a pending student correction and audit is visible', async ({ page }) => {
  const data = newStore();
  data.requests.push({ id: 'request-1', session_id: SESSION, student_id: STUDENT,
    desired_present: true, reason: 'GPS rejected my check-in', status: 'pending', created_at: STAMP });
  await fakeSupabase(page, data);
  await login(page, 'lecturer');
  await classroom(page);
  await page.getByRole('button', { name: 'Attendance & QR' }).click();
  await expect(page.getByText('GPS rejected my check-in')).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Correction request approved.')).toBeVisible();
  await expect(page.getByText('Registered: 1')).toBeVisible();
  await expect(page.getByText(/request_approved/u)).toBeVisible();
  expect(data.requests[0].status).toBe('approved');
  expect(data.roster).toHaveLength(1);
  expect(data.unexpected).toEqual([]);
});

test('lecturer publishes poll; student votes and sends feedback; results refresh', async ({ browser }) => {
  const data = newStore();
  const lecturerContext = await browser.newContext();
  const studentContext = await browser.newContext();
  try {
    const lecturer = await lecturerContext.newPage();
    const student = await studentContext.newPage();
    await fakeSupabase(lecturer, data);
    await fakeSupabase(student, data);
    await login(lecturer, 'lecturer');
    await classroom(lecturer);
    await lecturer.getByLabel('New question').fill('Choose a language');
    await lecturer.getByLabel('Answers (one per line)').fill('Java\nPython');
    await lecturer.getByRole('button', { name: 'Create and open poll' }).click();
    await expect(lecturer.getByText('Poll opened.')).toBeVisible();
    await expect(lecturer.getByText('Choose a language')).toBeVisible();
    await login(student, 'student');
    await classroom(student);
    await expect(student.getByText('Choose a language')).toBeVisible();
    await student.getByLabel('Java').check();
    await student.getByRole('button', { name: 'Submit vote' }).click();
    await expect(student.getByText('Vote accepted.')).toBeVisible();
    await student.getByLabel('Comment or suggestion').fill('Useful explanations');
    await student.getByRole('button', { name: 'Send feedback' }).click();
    await expect(student.getByText('Feedback sent.')).toBeVisible();
    await lecturer.getByRole('button', { name: 'Refresh data' }).click();
    await expect(lecturer.getByText('Java: 1')).toBeVisible();
    await expect(lecturer.getByText('Useful explanations')).toBeVisible();
    expect(data.votes).toHaveLength(1);
    expect(data.feedback).toHaveLength(1);
    expect(data.unexpected).toEqual([]);
  } finally {
    await lecturerContext.close();
    await studentContext.close();
  }
});


test('student can review permitted work without lecturer-only tools', async ({page}) => {
 const data=newStore(); await fakeSupabase(page,data); await login(page,'student');
 await page.getByRole('button',{name:'Homework review',exact:true}).click();
 await expect(page.getByLabel('Requirements / grading rubric')).toBeVisible();
 await expect(page.getByRole('button',{name:'Compare the two solutions'})).toBeDisabled();
 await page.getByLabel('Submission A — single UTF-8 source file').setInputFiles({name:'A.java',mimeType:'text/plain',buffer:Buffer.from('class A {}')});
 await page.getByLabel('Submission B — single UTF-8 source file').setInputFiles({name:'B.java',mimeType:'text/plain',buffer:Buffer.from('class B {}')});
 await page.getByLabel('Requirements / grading rubric').fill('Check correctness');
 await page.getByRole('checkbox',{name:/Both source files/}).check();
 await page.getByRole('button',{name:'Compare the two solutions'}).click();
 await expect(page.getByText('Fixture comparison: review duplicate handling.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Attendance & QR'})).toHaveCount(0);
 expect(data.unexpected).toEqual([]);
});
test('student can send feedback after class', async ({page}) => {
 const data=newStore(); data.sessions[0].status='closed'; await fakeSupabase(page,data);
 await login(page,'student'); await classroom(page);
 await page.getByLabel('Comment or suggestion').fill('Question after class');
 await page.getByRole('button',{name:'Send feedback'}).click();
 await expect(page.getByText('Feedback sent.')).toBeVisible();
 expect(data.feedback).toHaveLength(1);
 expect(data.unexpected).toEqual([]);
});
