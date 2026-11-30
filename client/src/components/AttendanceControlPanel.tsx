import { errorMessage } from '../lib/errorMessage';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';
import { downloadAttendanceCsv } from '../utils/csv';

declare global {
  interface Window {
    QRCode?: new (element: HTMLElement, config: { text: string; width: number; height: number }) => { clear(): void };
  }
}

type Gate = {
  session_id: string; confirmed_count: number; raw_detected_count: number | null;
  latitude: number; longitude: number; radius_m: number; max_accuracy_m: number;
  qr_token: string; qr_expires_at: string | null;
};
type AttendanceRecord = { student_id: string; checked_in_at: string; method: string };
type Profile = { id: string; display_name: string | null; role: string };
type Correction = {
  id: string; student_id: string; desired_present: boolean;
  reason: string; status: string; created_at: string;
};
type Audit = { id: string; actor_id: string; target_student_id: string | null; action: string; reason: string; created_at: string };
export type ApprovedHeadcount = { raw: number; confirmed: number; updateId: number };
const field: CSSProperties = { display: 'block', width: '100%', maxWidth: 420, boxSizing: 'border-box', padding: 10, margin: '6px 0 12px' };
const btn: CSSProperties = { minHeight: 44, padding: '8px 14px', marginRight: 8, marginBottom: 8 };
const card: CSSProperties = { background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 12, padding: 16, margin: '16px 0' };

function QrCode({ value }: { value: string }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!node.current) return;
    node.current.replaceChildren();
    if (window.QRCode) {
      new window.QRCode(node.current, { text: value, width: 220, height: 220 });
    }
    return () => { node.current?.replaceChildren(); };
  }, [value]);
  return <div ref={node} aria-label="Scannable QR code with class join URL" style={{ minHeight: 220, maxWidth: 220 }} />;
}

export default function AttendanceControlPanel({ sessionId, status, headcount }: {
  sessionId: string; status: string; headcount?: ApprovedHeadcount | null;
}) {
  const [gate, setGate] = useState<Gate | null>(null);
  const [count, setCount] = useState('');
  const [raw, setRaw] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radius, setRadius] = useState('200');
  const [accuracy, setAccuracy] = useState('200');
  const [reason, setReason] = useState('Lecturer approved class headcount');
  const [roster, setRoster] = useState<AttendanceRecord[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<Correction[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [targetStudent, setTargetStudent] = useState('');
  const [targetPresent, setTargetPresent] = useState(true);
  const [correctionReason, setCorrectionReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [qrVersion, setQrVersion] = useState(0);

  const refresh = useCallback(async () => {
    const [g, a, p, req, event] = await Promise.all([
      supabase.from('attendance_gates').select('*').eq('session_id', sessionId).maybeSingle(),
      supabase.from('attendance_records').select('student_id,checked_in_at,method').eq('session_id', sessionId).order('checked_in_at'),
      supabase.from('profiles').select('id,display_name,role'),
      supabase.from('attendance_correction_requests').select('id,student_id,desired_present,reason,status,created_at').eq('session_id', sessionId).order('created_at', { ascending: false }),
      supabase.from('attendance_audit_events').select('id,actor_id,target_student_id,action,reason,created_at').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(15),
    ]);
    const failure = g.error ?? a.error ?? p.error ?? req.error ?? event.error;
    if (failure) throw failure;
    const next = (g.data ?? null) as Gate | null;
    setGate(next);
    setRoster((a.data ?? []) as AttendanceRecord[]);
    setProfiles((p.data ?? []) as Profile[]);
    setRequests((req.data ?? []) as Correction[]);
    setAudit((event.data ?? []) as Audit[]);
    if (next) {
      setCount(String(next.confirmed_count));
      setRaw(next.raw_detected_count === null ? '' : String(next.raw_detected_count));
      setLat(String(next.latitude));
      setLng(String(next.longitude));
      setRadius(String(next.radius_m));
      setAccuracy(String(next.max_accuracy_m));
    }
  }, [sessionId]);

  useEffect(() => {
    void refresh().catch(err => setError(errorMessage(err)));
    const channel = supabase.channel('attendance-gate-' + sessionId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records', filter: 'session_id=eq.' + sessionId }, () => { void refresh().catch(() => {}); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_gates', filter: 'session_id=eq.' + sessionId }, () => { void refresh().catch(() => {}); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId]);

  useEffect(() => {
    if (headcount) {
      setCount(String(headcount.confirmed));
      setRaw(String(headcount.raw));
      setMessage(`Photo count ${headcount.raw}; corrected to ${headcount.confirmed}. Save the gate below to enforce capacity.`);
    }
  }, [headcount]);

  async function run(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true); setMessage(''); setError('');
    try { setMessage(await action()); await refresh(); }
    catch (e: unknown) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  function useLecturerGps() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setError('GPS requires a secure HTTPS page or localhost. Enter the approved venue coordinates manually.'); return;
    }
    navigator.geolocation.getCurrentPosition(
      p => { setLat(String(p.coords.latitude)); setLng(String(p.coords.longitude)); setError(''); setMessage(`Venue GPS captured (accuracy ~${Math.round(p.coords.accuracy)}m). Verify actual classroom location before saving.`); },
      e => setError(`Venue GPS unavailable (${e.message}). Enter approved coordinates manually.`),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }

  function saveGate() {
    const n = Number(count), rawN = raw === '' ? null : Number(raw);
    const latitude = Number(lat), longitude = Number(lng), rad = Number(radius), acc = Number(accuracy);
    if (!Number.isInteger(n) || n < 0 || n > 10000 ||
        (rawN !== null && (!Number.isInteger(rawN) || rawN < 0 || rawN > 10000)) ||
        !lat.trim() || !lng.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 ||
        !Number.isInteger(rad) || rad < 30 || rad > 1000 ||
        !Number.isInteger(acc) || acc < 10 || acc > 1000 || reason.trim().length < 3) {
      setError('Provide a valid count (0–10000), latitude/longitude, radius (30–1000m), accuracy (10–1000m) and reason.'); return;
    }
    void run(async () => {
      const { error: e } = await supabase.rpc('classflow_set_attendance_gate', {
        p_session_id: sessionId, p_confirmed_count: n, p_raw_detected_count: rawN,
        p_latitude: latitude, p_longitude: longitude, p_radius_m: rad,
        p_max_accuracy_m: acc, p_reason: reason.trim(),
      });
      if (e) throw e;
      return 'Confirmed capacity and approved venue saved in Supabase. Generate/rotate a QR to accept check-ins.';
    });
  }

  function rotateQr() {
    void run(async () => {
      const { data, error: e } = await supabase.rpc('classflow_rotate_attendance_qr', { p_session_id: sessionId, p_minutes: 10 });
      if (e) throw e;
      setQrVersion(v => v + 1);
      return `New QR ready. Expires: ${new Date(String((data as { expires_at: string }).expires_at)).toLocaleTimeString()}`;
    });
  }

  function manuallyCorrect() {
    if (!targetStudent || correctionReason.trim().length < 3) { setError('Choose a student and provide a correction reason.'); return; }
    void run(async () => {
      const { data, error: e } = await supabase.rpc('classflow_lecturer_correct_checkin', {
        p_session_id: sessionId, p_student_id: targetStudent, p_present: targetPresent, p_reason: correctionReason.trim(),
      });
      if (e) throw e;
      const state = String((data as { status: string })?.status ?? 'unknown');
      if (!['added', 'removed', 'unchanged'].includes(state)) throw Error(`Correction not applied: ${state}. Increase approved capacity first if full.`);
      setCorrectionReason('');
      return `Correction result: ${state}.`;
    });
  }

  function resolve(requestId: string, approve: boolean) {
    void run(async () => {
      const note = correctionReason.trim() || 'Lecturer reviewed correction request';
      const { data, error: e } = await supabase.rpc('classflow_lecturer_resolve_correction', {
        p_request_id: requestId, p_approve: approve, p_note: note,
      });
      if (e) throw e;
      const state = String((data as { status: string })?.status ?? 'unknown');
      if (!['approved', 'rejected'].includes(state)) throw Error(`Request unresolved: ${state}; adjust capacity if necessary.`);
      return `Correction request ${state}.`;
    });
  }

  const byId = new Map(profiles.map(p => [p.id, p]));
  const name = (id: string) => byId.get(id)?.display_name || id.slice(0, 8);
  const checked = roster.length;
  const remaining = gate ? Math.max(0, gate.confirmed_count - checked) : null;
  const qrActive = gate && gate.qr_expires_at && new Date(gate.qr_expires_at).getTime() > Date.now() && status === 'open';
  const origin = String(import.meta.env.VITE_CLASSFLOW_PUBLIC_ORIGIN || window.location.origin).replace(/\/$/u, '');
  const qrLink = qrActive ? `${origin}/?join=${gate!.qr_token}` : '';
  const publicHttps = origin.startsWith('https://');

  return <section style={card} aria-label="Lecturer QR GPS attendance settings">
    <h3>Attendance gate — QR + GPS + lecturer-confirmed capacity</h3>
    <p>Photo count is an anonymous estimate. Only your approved count limits authenticated check-ins. A QR link is not proof of physical presence.</p>
    {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
    {message && <p role="status" style={{ color: '#166534' }}>{message}</p>}
    <p><strong>Registered: {checked}</strong> · Confirmed capacity: <strong>{gate?.confirmed_count ?? 'not set'}</strong> · Remaining: <strong>{remaining ?? '—'}</strong></p>
    {gate && checked > gate.confirmed_count && <p role="alert" style={{ color: '#a32626' }}>Over capacity. Existing records remain; further check-ins are blocked.</p>}
    <h4>1. Confirm attendance quota and venue</h4>
    <label htmlFor="gate-count">Approved total count</label>
    <input id="gate-count" type="number" min="0" max="10000" style={field} value={count} onChange={e => setCount(e.target.value)}/>
    <label htmlFor="gate-raw">YOLO raw estimate (optional)</label>
    <input id="gate-raw" type="number" min="0" max="10000" style={field} value={raw} onChange={e => setRaw(e.target.value)}/>
    <button type="button" style={btn} onClick={useLecturerGps}>Use current device location as classroom venue</button>
    <label htmlFor="gate-lat">Classroom latitude</label>
    <input id="gate-lat" type="number" step="any" style={field} value={lat} onChange={e => setLat(e.target.value)}/>
    <label htmlFor="gate-lng">Classroom longitude</label>
    <input id="gate-lng" type="number" step="any" style={field} value={lng} onChange={e => setLng(e.target.value)}/>
    <label htmlFor="gate-radius">Allowed distance in metres (30–1000)</label>
    <input id="gate-radius" type="number" style={field} value={radius} onChange={e => setRadius(e.target.value)}/>
    <label htmlFor="gate-accuracy">Maximum reported GPS inaccuracy in metres (10–1000)</label>
    <input id="gate-accuracy" type="number" style={field} value={accuracy} onChange={e => setAccuracy(e.target.value)}/>
    <label htmlFor="gate-reason">Reason for approval/correction</label>
    <input id="gate-reason" style={field} value={reason} onChange={e => setReason(e.target.value)}/>
    <button type="button" style={btn} disabled={busy} onClick={saveGate}>Save approved count and venue</button>

    <h4>2. Student QR invitation (10-minute token)</h4>
    <button type="button" style={btn} disabled={busy || !gate || status !== 'open'} onClick={rotateQr}>Generate / rotate QR</button>
    {qrActive && <>
      <QrCode key={qrVersion} value={qrLink}/>
      <p><small>Expires: {new Date(gate.qr_expires_at!).toLocaleTimeString()}</small></p>
      <p style={{ overflowWrap: 'anywhere' }}>{qrLink}</p>
      <button type="button" style={btn} onClick={() => void navigator.clipboard.writeText(qrLink).then(() => setMessage('Join link copied')).catch(() => setError('Cannot copy link; copy the text manually.'))}>Copy QR link</button>
      {!publicHttps && <p role="alert" style={{ color: '#b45309' }}>This link is HTTP / localhost. GPS on a different phone generally requires an HTTPS-hosted student page. Set VITE_CLASSFLOW_PUBLIC_ORIGIN to its verified HTTPS URL.</p>}
    </>}

    <h4>3. Named attendance report</h4>
    <p>Only authorized lecturer accounts may read peer names in this single-class prototype.</p>
    <button type="button" style={btn} disabled={busy} onClick={() => void refresh().catch(e => setError(errorMessage(e)))}>Refresh report</button>
    <button type="button" style={btn} onClick={() => downloadAttendanceCsv(roster.map(r => ({
      studentId: r.student_id, displayName: byId.get(r.student_id)?.display_name || '', checkedInAt: r.checked_in_at, method: r.method,
    })), `attendance-named-${sessionId.slice(0,8)}.csv`)}>Export named CSV</button>
    {roster.length ? <ul>{roster.map((r,i) => <li key={i}>{name(r.student_id)} · {new Date(r.checked_in_at).toLocaleString()} · {r.method}</li>)}</ul> : <p>No check-ins yet.</p>}

    <h4>4. Lecturer manual correction (audited)</h4>
    <label htmlFor="gate-student">Student</label>
    <select id="gate-student" style={field} value={targetStudent} onChange={e => setTargetStudent(e.target.value)}>
      <option value="">Choose a student</option>
      {profiles.filter(p => p.role === 'student').map(p => <option key={p.id} value={p.id}>{p.display_name || p.id}</option>)}
    </select>
    <label htmlFor="gate-present">Correction</label>
    <select id="gate-present" style={field} value={targetPresent ? 'present' : 'absent'} onChange={e => setTargetPresent(e.target.value === 'present')}>
      <option value="present">Mark present</option><option value="absent">Remove attendance</option>
    </select>
    <label htmlFor="gate-correction-reason">Correction / resolution reason</label>
    <input id="gate-correction-reason" style={field} value={correctionReason} onChange={e => setCorrectionReason(e.target.value)} placeholder="Required audit explanation"/>
    <button type="button" style={btn} disabled={busy || !targetStudent} onClick={manuallyCorrect}>Apply audited correction</button>

    <h4>5. Student correction requests</h4>
    {requests.length ? <ul>{requests.map(r => <li key={r.id}>
      {name(r.student_id)} requests {r.desired_present ? 'present' : 'absent'}: {r.reason} ({r.status})
      {r.status === 'pending' && <> <button type="button" style={btn} disabled={busy} onClick={() => resolve(r.id,true)}>Approve</button>
      <button type="button" style={btn} disabled={busy} onClick={() => resolve(r.id,false)}>Reject</button></>}
    </li>)}</ul> : <p>No correction requests.</p>}
    <h4>6. Recent attendance audit events</h4>
    {audit.length ? <ul>{audit.map(a => <li key={a.id}>{a.action} · {a.target_student_id ? name(a.target_student_id) + ' · ' : ''}{a.reason} · {new Date(a.created_at).toLocaleString()}</li>)}</ul> : <p>No audit events yet.</p>}
  </section>;
}